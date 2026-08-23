"use client";

import { LocateFixed, TriangleAlert } from "lucide-react";

import { useEffect, useRef, useState } from "react";

import type {
  Map as LeafletMap,
  Marker as LeafletMarker,
  TileLayer as LeafletTileLayer,
} from "leaflet";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { useResolvedTheme } from "@/hooks/use-resolved-theme";

import { formatCourse, formatSpeed } from "@/lib/formatters/position";

import {
  formatAbsoluteTimestamp,
  formatRelativeTimestamp,
} from "@/lib/formatters/time";

import type { DeviceSummary, VehiclePosition } from "@/lib/traccar/types";

import {
  getVehicleOperationalStatus,
  type VehicleOperationalStatus,
} from "@/lib/vehicles/view";

type LeafletModule = typeof import("leaflet");

type VehicleMapProps = {
  device: DeviceSummary;
  position: VehiclePosition;
  isVisible?: boolean;
};

const BASEMAPS = {
  light: {
    base: "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",

    reference:
      "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
  },

  dark: {
    base: "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",

    reference:
      "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
  },
} as const;

const MAP_ATTRIBUTION =
  "Tiles &copy; Esri — Esri, HERE, Garmin, OpenStreetMap contributors and the GIS user community";

const MARKER_ANIMATION_DURATION_MS = 1_200;

const MAX_ANIMATED_DISTANCE_METERS = 50_000;

function getStatusLabel(status: VehicleOperationalStatus): string {
  switch (status) {
    case "online":
      return "En línea";

    case "offline":
      return "Sin conexión";

    case "unknown":
      return "Conexión desconocida";

    case "disabled":
      return "Deshabilitado";
  }
}

function normalizeCourse(course: number): number {
  return ((course % 360) + 360) % 360;
}

function getShortestCourseDelta(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

function easeOutCubic(progress: number): number {
  return 1 - Math.pow(1 - progress, 3);
}

function createVehicleIcon(
  leaflet: LeafletModule,
  status: VehicleOperationalStatus,
) {
  return leaflet.divIcon({
    className: "vehicle-marker-root",

    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -24],

    /*
     * El contenido es completamente estático.
     * No interpolamos nombres ni datos de usuario
     * dentro del HTML.
     */
    html: `
      <span class="vehicle-marker vehicle-marker--${status}">
        <span class="vehicle-marker__surface">
          <span class="vehicle-marker__direction">
            <svg
              aria-hidden="true"
              viewBox="0 0 36 36"
              focusable="false"
            >
              <path
                d="M18 3 30 31 18 26 6 31 18 3Z"
                fill="currentColor"
              />
            </svg>
          </span>

          <span
            class="vehicle-marker__status"
            aria-hidden="true"
          ></span>
        </span>
      </span>
    `,
  });
}

function setMarkerCourse(marker: LeafletMarker, course: number) {
  const element = marker.getElement();

  const directionElement = element?.querySelector<HTMLElement>(
    ".vehicle-marker__direction",
  );

  directionElement?.style.setProperty(
    "--vehicle-course",
    `${normalizeCourse(course)}deg`,
  );
}

function buildPopupContent(
  device: DeviceSummary,
  position: VehiclePosition,
): HTMLElement {
  const container = document.createElement("div");

  container.className = "vehicle-map-popup";

  const heading = document.createElement("p");

  heading.className = "vehicle-map-popup__heading";

  heading.textContent = device.name;

  const status = document.createElement("p");

  status.className = "vehicle-map-popup__status";

  status.textContent = getStatusLabel(getVehicleOperationalStatus(device));

  const details = document.createElement("dl");

  details.className = "vehicle-map-popup__details";

  function appendDetail(label: string, value: string) {
    const wrapper = document.createElement("div");

    const term = document.createElement("dt");

    const description = document.createElement("dd");

    term.textContent = label;
    description.textContent = value;

    wrapper.append(term, description);

    details.append(wrapper);
  }

  appendDetail("Velocidad", `${formatSpeed(position.speedKph)} km/h`);

  appendDetail("Rumbo", formatCourse(position.course));

  appendDetail("Último dato GPS", formatRelativeTimestamp(position.fixTime));

  container.append(heading, status, details);

  return container;
}

function createMarkerLabel(
  device: DeviceSummary,
  position: VehiclePosition,
): string {
  const statusLabel = getStatusLabel(getVehicleOperationalStatus(device));

  return [
    `Ubicación de ${device.name}.`,
    `${statusLabel}.`,
    `${formatSpeed(position.speedKph)} kilómetros por hora.`,
    `Rumbo ${Math.round(position.course)} grados.`,
    "Presiona Enter o Espacio para abrir los detalles.",
  ].join(" ");
}

function configureMarkerAccessibility(
  marker: LeafletMarker,
  label: string,
): () => void {
  const markerElement = marker.getElement();

  if (!markerElement) {
    return () => {};
  }

  markerElement.setAttribute("role", "button");

  markerElement.setAttribute("aria-label", label);

  markerElement.setAttribute("title", label);

  markerElement.setAttribute("tabindex", "0");

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();

    marker.openPopup();
  }

  markerElement.addEventListener("keydown", handleKeyDown);

  return () => {
    markerElement.removeEventListener("keydown", handleKeyDown);
  };
}

export function VehicleMap({
  device,
  position,
  isVisible = true,
}: VehicleMapProps) {
  const resolvedTheme = useResolvedTheme();

  const prefersReducedMotion = usePrefersReducedMotion();

  const mapContainerRef = useRef<HTMLDivElement>(null);

  const leafletRef = useRef<LeafletModule | null>(null);

  const mapRef = useRef<LeafletMap | null>(null);

  const markerRef = useRef<LeafletMarker | null>(null);

  const baseLayerRef = useRef<LeafletTileLayer | null>(null);

  const referenceLayerRef = useRef<LeafletTileLayer | null>(null);

  const animationFrameRef = useRef<number | null>(null);

  const markerAccessibilityCleanupRef = useRef<(() => void) | null>(null);

  const currentCourseRef = useRef(normalizeCourse(position.course));

  const currentStatusRef = useRef(getVehicleOperationalStatus(device));

  /*
   * El componente se monta con una posición válida.
   * Las referencias evitan reinicializar Leaflet en
   * cada actualización del polling.
   */
  const initialDeviceRef = useRef(device);

  const initialPositionRef = useRef(position);

  const [isMapReady, setIsMapReady] = useState(false);

  const [isTilesLoading, setIsTilesLoading] = useState(true);

  const [tilesFailed, setTilesFailed] = useState(false);

  const [isFollowing, setIsFollowing] = useState(true);

  /*
   * Inicialización única de Leaflet.
   */
  useEffect(() => {
    let disposed = false;

    let resizeObserver: ResizeObserver | null = null;

    let mapKeyboardHandler: ((event: KeyboardEvent) => void) | null = null;

    let dragStartHandler: (() => void) | null = null;

    async function initializeMap() {
      const container = mapContainerRef.current;

      if (!container) {
        return;
      }

      const leaflet = await import("leaflet");

      if (disposed) {
        return;
      }

      leafletRef.current = leaflet;

      const initialPosition = initialPositionRef.current;

      const initialDevice = initialDeviceRef.current;

      const initialLatLng = leaflet.latLng(
        initialPosition.latitude,
        initialPosition.longitude,
      );

      const map = leaflet.map(container, {
        zoomControl: false,
        attributionControl: true,
        keyboard: true,
        scrollWheelZoom: true,
        doubleClickZoom: true,
        dragging: true,
        minZoom: 2,
        maxZoom: 19,
      });

      map.setView(initialLatLng, 15, {
        animate: false,
      });

      leaflet.control
        .zoom({
          position: "bottomright",
          zoomInTitle: "Acercar",
          zoomOutTitle: "Alejar",
        })
        .addTo(map);

      const initialStatus = getVehicleOperationalStatus(initialDevice);

      const marker = leaflet
        .marker(initialLatLng, {
          icon: createVehicleIcon(leaflet, initialStatus),

          keyboard: true,
          riseOnHover: true,
          zIndexOffset: 1_000,
        })
        .addTo(map);

      marker.bindPopup(buildPopupContent(initialDevice, initialPosition), {
        closeButton: false,
        autoPan: true,
        minWidth: 190,
      });

      setMarkerCourse(marker, initialPosition.course);

      markerAccessibilityCleanupRef.current = configureMarkerAccessibility(
        marker,
        createMarkerLabel(initialDevice, initialPosition),
      );

      mapRef.current = map;
      markerRef.current = marker;

      dragStartHandler = () => {
        setIsFollowing(false);
      };

      map.on("dragstart", dragStartHandler);

      mapKeyboardHandler = (event) => {
        if (
          event.key === "ArrowUp" ||
          event.key === "ArrowDown" ||
          event.key === "ArrowLeft" ||
          event.key === "ArrowRight"
        ) {
          setIsFollowing(false);
        }
      };

      container.addEventListener("keydown", mapKeyboardHandler);

      container.setAttribute(
        "aria-label",
        `Mapa de ubicación de ${initialDevice.name}`,
      );

      container.setAttribute("aria-describedby", "vehicle-map-instructions");

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          map.invalidateSize({
            pan: false,
          });
        });

        resizeObserver.observe(container);
      }

      window.setTimeout(() => {
        map.invalidateSize({
          pan: false,
        });
      }, 0);

      setIsMapReady(true);
    }

    void initializeMap();

    return () => {
      disposed = true;

      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current);
      }

      markerAccessibilityCleanupRef.current?.();

      resizeObserver?.disconnect();

      const container = mapContainerRef.current;

      if (container && mapKeyboardHandler) {
        container.removeEventListener("keydown", mapKeyboardHandler);
      }

      const map = mapRef.current;

      if (map && dragStartHandler) {
        map.off("dragstart", dragStartHandler);
      }

      map?.remove();

      mapRef.current = null;
      markerRef.current = null;
      leafletRef.current = null;
      baseLayerRef.current = null;
      referenceLayerRef.current = null;
    };
  }, []);

  /*
   * Leaflet puede haberse inicializado mientras su
   * panel responsive estaba oculto. Cuando vuelve
   * a ser visible, recalculamos su tamaño.
   */
  useEffect(() => {
    if (!isMapReady || !isVisible) {
      return;
    }

    const map = mapRef.current;

    if (!map) {
      return;
    }

    let secondFrame: number | null = null;

    const firstFrame = window.requestAnimationFrame(() => {
      map.invalidateSize({
        pan: false,
      });

      /*
       * El segundo frame cubre cambios de layout
       * que terminan de resolverse después del
       * primer cálculo del navegador.
       */
      secondFrame = window.requestAnimationFrame(() => {
        map.invalidateSize({
          pan: false,
        });
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);

      if (secondFrame !== null) {
        window.cancelAnimationFrame(secondFrame);
      }
    };
  }, [isMapReady, isVisible]);

  /*
   * Cambiar light/dark sustituye únicamente las
   * capas base. El mapa, zoom y marcador no se
   * reinicializan.
   */
  useEffect(() => {
    if (!isMapReady) {
      return;
    }

    const leaflet = leafletRef.current;

    const map = mapRef.current;

    if (!leaflet || !map) {
      return;
    }

    setIsTilesLoading(true);
    setTilesFailed(false);

    if (baseLayerRef.current && map.hasLayer(baseLayerRef.current)) {
      map.removeLayer(baseLayerRef.current);
    }

    if (referenceLayerRef.current && map.hasLayer(referenceLayerRef.current)) {
      map.removeLayer(referenceLayerRef.current);
    }

    const basemap = BASEMAPS[resolvedTheme];

    const baseLayer = leaflet.tileLayer(basemap.base, {
      attribution: MAP_ATTRIBUTION,

      minZoom: 2,
      maxZoom: 19,
      maxNativeZoom: 16,

      keepBuffer: 4,
      updateWhenIdle: false,
    });

    const referenceLayer = leaflet.tileLayer(basemap.reference, {
      minZoom: 2,
      maxZoom: 19,
      maxNativeZoom: 16,

      keepBuffer: 4,
      updateWhenIdle: false,
    });

    function handleTilesLoaded() {
      setIsTilesLoading(false);
    }

    function handleTileError() {
      setIsTilesLoading(false);
      setTilesFailed(true);
    }

    baseLayer.on("load", handleTilesLoaded);

    baseLayer.on("tileerror", handleTileError);

    baseLayer.addTo(map);
    referenceLayer.addTo(map);

    baseLayerRef.current = baseLayer;

    referenceLayerRef.current = referenceLayer;

    return () => {
      baseLayer.off("load", handleTilesLoaded);

      baseLayer.off("tileerror", handleTileError);

      if (map.hasLayer(baseLayer)) {
        map.removeLayer(baseLayer);
      }

      if (map.hasLayer(referenceLayer)) {
        map.removeLayer(referenceLayer);
      }
    };
  }, [isMapReady, resolvedTheme]);

  /*
   * Actualiza icono, popup y descripción accesible.
   * El icono solo se reemplaza si cambia el estado.
   */
  useEffect(() => {
    if (!isMapReady) {
      return;
    }

    const leaflet = leafletRef.current;

    const marker = markerRef.current;

    if (!leaflet || !marker) {
      return;
    }

    const nextStatus = getVehicleOperationalStatus(device);

    if (nextStatus !== currentStatusRef.current) {
      marker.setIcon(createVehicleIcon(leaflet, nextStatus));

      currentStatusRef.current = nextStatus;

      window.requestAnimationFrame(() => {
        setMarkerCourse(marker, currentCourseRef.current);
      });
    }

    marker.setPopupContent(buildPopupContent(device, position));

    markerAccessibilityCleanupRef.current?.();

    markerAccessibilityCleanupRef.current = configureMarkerAccessibility(
      marker,
      createMarkerLabel(device, position),
    );

    const container = mapContainerRef.current;

    container?.setAttribute(
      "aria-label",
      `Mapa de ubicación de ${device.name}`,
    );
  }, [device, isMapReady, position]);

  /*
   * Interpolación visual del marcador.
   */
  useEffect(() => {
    if (!isMapReady) {
      return;
    }

    const leaflet = leafletRef.current;

    const markerCandidate = markerRef.current;

    const mapCandidate = mapRef.current;

    /*
     * Los refs pueden ser null antes de que Leaflet
     * termine de inicializarse o después del cleanup.
     */
    if (leaflet === null || markerCandidate === null || mapCandidate === null) {
      return;
    }

    /*
     * Creamos referencias locales estables.
     *
     * Desde este punto, TypeScript sabe que marker
     * y map no pueden ser null, incluso dentro de
     * las funciones anidadas de la animación.
     */
    const marker: LeafletMarker = markerCandidate;

    const map: LeafletMap = mapCandidate;

    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current);

      animationFrameRef.current = null;
    }

    const startingPosition = marker.getLatLng();

    const targetPosition = leaflet.latLng(
      position.latitude,
      position.longitude,
    );

    const distance = startingPosition.distanceTo(targetPosition);

    const startingCourse = currentCourseRef.current;

    const targetCourse = normalizeCourse(position.course);

    const courseDelta = getShortestCourseDelta(startingCourse, targetCourse);

    function applyFinalPosition() {
      marker.setLatLng(targetPosition);

      setMarkerCourse(marker, targetCourse);

      currentCourseRef.current = targetCourse;
    }

    if (prefersReducedMotion || distance > MAX_ANIMATED_DISTANCE_METERS) {
      applyFinalPosition();
    } else {
      const animationStart = performance.now();

      function animateMarker(currentTime: number) {
        const elapsed = currentTime - animationStart;

        const progress = Math.min(1, elapsed / MARKER_ANIMATION_DURATION_MS);

        const easedProgress = easeOutCubic(progress);

        const latitude =
          startingPosition.lat +
          (targetPosition.lat - startingPosition.lat) * easedProgress;

        const longitude =
          startingPosition.lng +
          (targetPosition.lng - startingPosition.lng) * easedProgress;

        const currentCourse = normalizeCourse(
          startingCourse + courseDelta * easedProgress,
        );

        marker.setLatLng([latitude, longitude]);

        setMarkerCourse(marker, currentCourse);

        currentCourseRef.current = currentCourse;

        if (progress < 1) {
          animationFrameRef.current =
            window.requestAnimationFrame(animateMarker);

          return;
        }

        animationFrameRef.current = null;

        applyFinalPosition();
      }

      animationFrameRef.current = window.requestAnimationFrame(animateMarker);
    }

    /*
     * El seguimiento solo se suspende si el operador
     * arrastra o navega manualmente por el mapa.
     */
    if (isFollowing) {
      const mapDistance = map.getCenter().distanceTo(targetPosition);

      if (mapDistance > MAX_ANIMATED_DISTANCE_METERS) {
        map.setView(targetPosition, Math.max(map.getZoom(), 14), {
          animate: false,
        });
      } else {
        map.panTo(targetPosition, {
          animate: !prefersReducedMotion,

          duration: MARKER_ANIMATION_DURATION_MS / 1_000,

          easeLinearity: 0.25,
        });
      }
    }

    return () => {
      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current);

        animationFrameRef.current = null;
      }
    };
  }, [
    isFollowing,
    isMapReady,
    position.course,
    position.id,
    position.latitude,
    position.longitude,
    prefersReducedMotion,
  ]);

  function recenterVehicle() {
    setIsFollowing(true);

    const leaflet = leafletRef.current;

    const map = mapRef.current;

    if (!leaflet || !map) {
      return;
    }

    map.panTo(leaflet.latLng(position.latitude, position.longitude), {
      animate: !prefersReducedMotion,

      duration: prefersReducedMotion ? 0 : 0.8,
    });
  }

  return (
    <div className="relative size-full min-h-112 overflow-hidden bg-surface-subtle">
      <p id="vehicle-map-instructions" className="sr-only">
        Mapa interactivo. Utiliza las flechas para desplazarlo y los controles
        de acercamiento y alejamiento para cambiar el nivel de zoom. Al mover el
        mapa se pausa el seguimiento automático.
      </p>

      <div
        ref={mapContainerRef}
        role="region"
        aria-label={`Mapa de ubicación de ${device.name}`}
        aria-describedby="vehicle-map-instructions"
        className="size-full min-h-112"
      />

      <button
        type="button"
        aria-pressed={isFollowing}
        aria-label={
          isFollowing
            ? "Centrar en el vehículo"
            : "Centrar en el vehículo y reanudar seguimiento"
        }
        title={isFollowing ? "Centrar en el vehículo" : "Centrar y seguir"}
        onClick={recenterVehicle}
        className={`absolute right-3 top-3 z-800 inline-flex h-10 items-center gap-2 rounded-control border px-3 text-xs font-semibold shadow-overlay transition-colors duration-150 ease-out ${
          isFollowing
            ? "border-accent-content bg-accent-soft text-accent-content"
            : "border-control bg-surface text-foreground hover:border-control-hover hover:bg-surface-subtle"
        }`}
      >
        <LocateFixed aria-hidden="true" size={16} strokeWidth={1.8} />

        <span>{isFollowing ? "Centrar" : "Centrar y seguir"}</span>
      </button>

      {isTilesLoading && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-8 left-3 z-800 rounded-control border border-divider bg-surface px-2.5 py-1.5 text-xs text-secondary shadow-overlay"
        >
          Cargando cartografía…
        </div>
      )}

      {tilesFailed && (
        <div
          role="status"
          className="absolute bottom-8 left-3 z-800 flex max-w-xs items-start gap-2 rounded-control border border-warning-border bg-warning-surface px-3 py-2 text-xs text-warning shadow-overlay"
        >
          <TriangleAlert
            aria-hidden="true"
            size={15}
            strokeWidth={1.8}
            className="mt-0.5 shrink-0"
          />

          <span>
            La cartografía no se cargó por completo. La ubicación sigue
            disponible.
          </span>
        </div>
      )}
    </div>
  );
}
