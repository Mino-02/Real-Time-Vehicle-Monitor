"use client";

import {
  Ban,
  CircleHelp,
  Eye,
  ListFilter,
  LoaderCircle,
  Radio,
  Search,
  SearchX,
  Truck,
  WifiOff,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import { VehicleStatus } from "@/components/monitor/vehicle-status";

import { DataFreshnessStatus } from "@/components/monitor/data-freshness-status";

import type { DeviceSummary } from "@/lib/traccar/types";

import {
  getVehicleFilterCounts,
  getVehicleSearchText,
  isVehicleFilter,
  matchesVehicleFilter,
  normalizeVehicleSearch,
  type VehicleFilter,
} from "@/lib/vehicles/view";

type VehicleListProps = {
  devices: DeviceSummary[];
  selectedDeviceId: number | null;
  onSelectDevice: (deviceId: number) => void;
  filterStorageKey: string;
  searchFocusRequest: number;
  shortcutsEnabled: boolean;
};

type FilterOption = {
  value: VehicleFilter;
  label: string;
  icon: LucideIcon;
};

const FILTER_OPTIONS: FilterOption[] = [
  {
    value: "all",
    label: "Todos",
    icon: ListFilter,
  },
  {
    value: "online",
    label: "En línea",
    icon: Radio,
  },
  {
    value: "offline",
    label: "Sin conexión",
    icon: WifiOff,
  },
  {
    value: "unknown",
    label: "Desconocidos",
    icon: CircleHelp,
  },
  {
    value: "disabled",
    label: "Deshabilitados",
    icon: Ban,
  },
];

export function VehicleList({
  devices,
  selectedDeviceId,
  onSelectDevice,
  filterStorageKey,
  searchFocusRequest,
  shortcutsEnabled,
}: VehicleListProps) {
  const rowReferences = useRef(new Map<number, HTMLButtonElement>());
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");

  const deferredQuery = useDeferredValue(query);

  const [filter, setFilter] = useState<VehicleFilter>("all");

  const [focusedDeviceId, setFocusedDeviceId] = useState<number | null>(
    selectedDeviceId,
  );

  const [now, setNow] = useState(() => Date.now());

  const isFiltering = query !== deferredQuery;

  useEffect(() => {
    if (searchFocusRequest <= 0) {
      return;
    }

    const searchInput = searchInputRef.current;

    if (!searchInput) {
      return;
    }

    searchInput.focus();
    searchInput.select();
  }, [searchFocusRequest]);

  useEffect(() => {
    try {
      const storedFilter = window.localStorage.getItem(filterStorageKey);

      if (isVehicleFilter(storedFilter)) {
        setFilter(storedFilter);
      }
    } catch {
      // El filtro continúa funcionando
      // aunque no pueda persistirse.
    }
  }, [filterStorageKey]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const filterCounts = useMemo(
    () => getVehicleFilterCounts(devices),
    [devices],
  );

  const normalizedQuery = useMemo(
    () => normalizeVehicleSearch(deferredQuery),
    [deferredQuery],
  );

  const filteredDevices = useMemo(
    () =>
      devices.filter((device) => {
        const passesFilter = matchesVehicleFilter(device, filter);

        if (!passesFilter) {
          return false;
        }

        if (!normalizedQuery) {
          return true;
        }

        return getVehicleSearchText(device).includes(normalizedQuery);
      }),
    [devices, filter, normalizedQuery],
  );

  const selectedDeviceExists =
    selectedDeviceId !== null &&
    devices.some((device) => device.id === selectedDeviceId);

  const selectedDeviceIsVisible =
    selectedDeviceId !== null &&
    filteredDevices.some((device) => device.id === selectedDeviceId);

  useEffect(() => {
    if (filteredDevices.length === 0) {
      if (focusedDeviceId !== null) {
        setFocusedDeviceId(null);
      }

      return;
    }

    const focusedDeviceIsVisible =
      focusedDeviceId !== null &&
      filteredDevices.some((device) => device.id === focusedDeviceId);

    if (focusedDeviceIsVisible) {
      return;
    }

    const nextFocusedDevice =
      selectedDeviceIsVisible && selectedDeviceId !== null
        ? selectedDeviceId
        : filteredDevices[0].id;

    setFocusedDeviceId(nextFocusedDevice);
  }, [
    filteredDevices,
    focusedDeviceId,
    selectedDeviceId,
    selectedDeviceIsVisible,
  ]);

  function updateFilter(nextFilter: VehicleFilter) {
    setFilter(nextFilter);

    try {
      window.localStorage.setItem(filterStorageKey, nextFilter);
    } catch {
      // La selección sigue funcionando
      // durante la sesión.
    }
  }

  function clearFilters() {
    setQuery("");
    updateFilter("all");
  }

  function registerRowReference(
    deviceId: number,
    node: HTMLButtonElement | null,
  ) {
    if (node) {
      rowReferences.current.set(deviceId, node);

      return;
    }

    rowReferences.current.delete(deviceId);
  }

  function focusVehicleAtIndex(index: number) {
    if (index < 0 || index >= filteredDevices.length) {
      return;
    }

    const deviceId = filteredDevices[index].id;

    setFocusedDeviceId(deviceId);

    rowReferences.current.get(deviceId)?.focus();
  }

  function handleVehicleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    deviceId: number,
  ) {
    const currentIndex = filteredDevices.findIndex(
      (device) => device.id === deviceId,
    );

    if (currentIndex < 0) {
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();

        focusVehicleAtIndex(
          Math.min(currentIndex + 1, filteredDevices.length - 1),
        );

        break;

      case "ArrowUp":
        event.preventDefault();

        focusVehicleAtIndex(Math.max(currentIndex - 1, 0));

        break;

      case "Home":
        event.preventDefault();
        focusVehicleAtIndex(0);
        break;

      case "End":
        event.preventDefault();

        focusVehicleAtIndex(filteredDevices.length - 1);

        break;

      case "PageDown":
        event.preventDefault();

        focusVehicleAtIndex(
          Math.min(currentIndex + 10, filteredDevices.length - 1),
        );

        break;

      case "PageUp":
        event.preventDefault();

        focusVehicleAtIndex(Math.max(currentIndex - 10, 0));

        break;
    }
  }

  const activeTabStopId =
    focusedDeviceId !== null &&
    filteredDevices.some((device) => device.id === focusedDeviceId)
      ? focusedDeviceId
      : selectedDeviceIsVisible
        ? selectedDeviceId
        : (filteredDevices[0]?.id ?? null);

  return (
    <section
      aria-labelledby="vehicle-list-heading"
      className="flex h-full min-h-0 flex-col bg-surface"
    >
      <header className="shrink-0 border-b border-divider p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="vehicle-list-heading"
              className="text-sm font-semibold text-foreground"
            >
              Vehículos
            </h2>

            <p className="mt-0.5 text-xs text-muted">
              Selecciona una unidad para monitorearla.
            </p>
          </div>

          <span className="data-numeric text-xs font-medium text-secondary">
            {filteredDevices.length} de {devices.length}
          </span>
        </div>

        <div className="relative mt-3">
          <label htmlFor="vehicle-search" className="sr-only">
            Buscar vehículos
          </label>

          <Search
            aria-hidden="true"
            size={16}
            strokeWidth={1.8}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />

          <input
            id="vehicle-search"
            type="search"
            value={query}
            autoComplete="off"
            spellCheck={false}
            ref={searchInputRef}
            aria-keyshortcuts={shortcutsEnabled ? "/" : undefined}
            aria-controls="vehicle-results"
            placeholder="Nombre, ID, modelo…"
            onChange={(event) => setQuery(event.target.value)}
            className="h-10 w-full rounded-control border border-control bg-surface pl-9 pr-10 text-sm text-foreground transition-colors duration-150 ease-out hover:border-control-hover"
          />

          {!query && shortcutsEnabled && (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 inline-flex min-h-6 min-w-6 -translate-y-1/2 items-center justify-center rounded-sm border border-divider bg-surface-subtle px-1 font-mono text-[11px] font-semibold text-muted"
            >
              /
            </kbd>
          )}

          {query && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              title="Limpiar búsqueda"
              onClick={() => setQuery("")}
              className="absolute right-0 top-0 grid size-10 place-items-center rounded-control text-muted transition-colors duration-150 ease-out hover:bg-surface-subtle hover:text-foreground"
            >
              <X aria-hidden="true" size={16} strokeWidth={1.8} />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filtrar vehículos por estado"
          className="mt-2 flex gap-1.5 overflow-x-auto pb-1"
        >
          {FILTER_OPTIONS.map(({ value, label, icon: Icon }) => {
            const isActive = filter === value;

            return (
              <button
                key={value}
                type="button"
                aria-pressed={isActive}
                onClick={() => updateFilter(value)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border px-2.5 text-xs font-medium transition-colors duration-150 ease-out ${
                  isActive
                    ? "border-accent-content bg-accent-soft text-accent-content"
                    : "border-divider bg-surface text-secondary hover:border-control-hover hover:bg-surface-subtle hover:text-foreground"
                }`}
              >
                <Icon aria-hidden="true" size={14} strokeWidth={1.8} />

                <span>{label}</span>

                <span
                  className={`data-numeric rounded-sm px-1.5 py-0.5 text-[11px] ${
                    isActive
                      ? "bg-surface text-accent-content"
                      : "bg-surface-subtle text-muted"
                  }`}
                >
                  {filterCounts[value]}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b border-divider px-3 py-2">
        <p aria-live="polite" aria-atomic="true" className="text-xs text-muted">
          {filteredDevices.length === 1
            ? "1 resultado"
            : `${filteredDevices.length} resultados`}
        </p>

        {isFiltering && (
          <span
            role="status"
            className="flex items-center gap-1.5 text-xs text-muted"
          >
            <LoaderCircle
              aria-hidden="true"
              size={13}
              className="animate-spin motion-reduce:animate-none"
            />
            Actualizando
          </span>
        )}
      </div>

      {selectedDeviceExists && !selectedDeviceIsVisible && (
        <div
          role="status"
          className="flex shrink-0 items-center justify-between gap-3 border-b border-divider bg-accent-soft px-3 py-2"
        >
          <p className="flex min-w-0 items-center gap-2 text-xs text-secondary">
            <Eye
              aria-hidden="true"
              size={15}
              strokeWidth={1.8}
              className="shrink-0 text-accent-content"
            />

            <span className="truncate">
              El vehículo seleccionado está oculto por los filtros.
            </span>
          </p>

          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex min-h-8 shrink-0 items-center rounded-control px-2 text-xs font-semibold text-accent-content underline-offset-4 hover:bg-surface hover:underline"
          >
            Mostrar
          </button>
        </div>
      )}

      <p id="vehicle-list-instructions" className="sr-only">
        Usa las flechas arriba y abajo para recorrer la lista. Usa Inicio y Fin
        para ir al primer o último vehículo. Presiona Enter o Espacio para
        seleccionar.
      </p>

      {filteredDevices.length > 0 ? (
        <div className="min-h-0 flex-1 overflow-y-auto scroll-py-2">
          <ul
            id="vehicle-results"
            aria-labelledby="vehicle-list-heading"
            aria-describedby="vehicle-list-instructions"
            aria-busy={isFiltering}
            className="divide-y divide-divider"
          >
            {filteredDevices.map((device) => {
              const isSelected = device.id === selectedDeviceId;

              const isTabStop = device.id === activeTabStopId;

              return (
                <li key={device.id}>
                  <button
                    ref={(node) => registerRowReference(device.id, node)}
                    type="button"
                    tabIndex={isTabStop ? 0 : -1}
                    aria-current={isSelected ? "true" : undefined}
                    onFocus={() => setFocusedDeviceId(device.id)}
                    onClick={() => {
                      setFocusedDeviceId(device.id);

                      onSelectDevice(device.id);
                    }}
                    onKeyDown={(event) =>
                      handleVehicleKeyDown(event, device.id)
                    }
                    className={`focus-inset relative grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center border-l-2 px-3 py-2 text-left transition-colors duration-150 ease-out focus-visible:z-10 ${
                      isSelected
                        ? "border-l-accent-content bg-accent-soft"
                        : "border-l-transparent bg-surface hover:bg-surface-subtle"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`grid size-8 shrink-0 place-items-center rounded-control border ${
                          isSelected
                            ? "border-accent-content bg-surface text-accent-content"
                            : "border-divider bg-surface-subtle text-muted"
                        }`}
                      >
                        <Truck size={16} strokeWidth={1.8} />
                      </span>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {device.name}
                        </p>

                        <p className="mt-0.5 truncate text-xs text-muted">
                          {device.uniqueId}

                          {device.model ? ` · ${device.model}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="ml-3 flex min-w-30 flex-col items-end gap-1">
                      <VehicleStatus device={device} />

                      <DataFreshnessStatus
                        timestamp={device.lastUpdate}
                        now={now}
                        content="age"
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center p-5">
          <div className="max-w-xs text-center">
            <SearchX
              aria-hidden="true"
              size={26}
              strokeWidth={1.6}
              className="mx-auto text-muted"
            />

            <h3 className="mt-3 text-sm font-semibold text-foreground">
              No hay coincidencias
            </h3>

            <p className="mt-1 text-sm leading-6 text-secondary">
              Ajusta el texto de búsqueda o cambia el filtro de estado.
            </p>

            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex h-9 items-center justify-center rounded-control border border-control bg-surface px-3 text-sm font-medium text-foreground transition-colors duration-150 ease-out hover:border-control-hover hover:bg-surface-subtle"
            >
              Limpiar filtros
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
