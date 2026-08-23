"use client";

import { LoaderCircle, RotateCw, ServerOff, Truck } from "lucide-react";

import { useRouter } from "next/navigation";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { LogoutButton } from "@/components/auth/logout-button";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { FleetSummary } from "@/components/monitor/fleet-summary";
import { SelectedVehiclePanel } from "@/components/monitor/selected-vehicle-panel";
import { VehicleList } from "@/components/monitor/vehicle-list";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { VehicleMapPanel } from "@/components/map/vehicle-map-panel";
import { useVehiclePosition } from "@/hooks/use-vehicle-position";

import type {
  ApiErrorResponse,
  DeviceSummary,
  DevicesResponse,
  SessionUser,
} from "@/lib/traccar/types";

type DevicesLoadState =
  | {
      status: "loading";
    }
  | {
      status: "success";
      data: DevicesResponse;
    }
  | {
      status: "error";
      message: string;
      retryable: boolean;
    };

type MonitorWorkspaceProps = {
  user: SessionUser;
};

const EMPTY_DEVICES: DeviceSummary[] = [];

const updateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function formatUpdateTime(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "Actualización reciente";
  }

  return updateTimeFormatter.format(date);
}

function parseDeviceId(value: string | null): number | null {
  if (!value) {
    return null;
  }

  const parsedValue = Number(value);

  if (!Number.isSafeInteger(parsedValue) || parsedValue <= 0) {
    return null;
  }

  return parsedValue;
}

function isErrorPayload(value: unknown): value is ApiErrorResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return "error" in value;
}

function FleetConnectionStatus({ state }: { state: DevicesLoadState }) {
  if (state.status === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-w-40 items-center gap-2 text-xs font-medium text-secondary"
      >
        <LoaderCircle
          aria-hidden="true"
          size={15}
          strokeWidth={1.8}
          className="animate-spin motion-reduce:animate-none"
        />

        <span>Sincronizando flota</span>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-w-40 items-center gap-2 text-xs font-medium text-warning"
      >
        <ServerOff aria-hidden="true" size={15} strokeWidth={1.8} />

        <span>Datos no disponibles</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-w-40 items-center gap-2 text-xs font-medium text-secondary"
    >
      <Truck aria-hidden="true" size={15} strokeWidth={1.8} />

      <span className="data-numeric">{state.data.meta.total} vehículos</span>
    </div>
  );
}

function FleetLoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-0 flex-1 flex-col"
    >
      <span className="sr-only">Cargando vehículos</span>

      <div
        aria-hidden="true"
        className="grid shrink-0 grid-cols-2 gap-px bg-divider md:grid-cols-5"
      >
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse bg-surface px-4 py-3 motion-reduce:animate-none"
          >
            <div className="h-3 w-20 rounded-control bg-surface-strong" />

            <div className="mt-3 h-6 w-12 rounded-control bg-surface-strong" />
          </div>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="grid min-h-0 flex-1 border-t border-divider lg:grid-cols-[24rem_minmax(0,1fr)]"
      >
        <div className="border-b border-divider p-3 lg:border-b-0 lg:border-r">
          <div className="animate-pulse space-y-3 motion-reduce:animate-none">
            <div className="h-4 w-24 rounded-control bg-surface-strong" />

            <div className="h-10 w-full rounded-control bg-surface-strong" />

            <div className="flex gap-2">
              <div className="h-9 w-20 rounded-control bg-surface-strong" />
              <div className="h-9 w-24 rounded-control bg-surface-strong" />
            </div>

            {Array.from({
              length: 6,
            }).map((_, index) => (
              <div key={index} className="h-14 border-t border-divider py-2">
                <div className="h-4 w-36 rounded-control bg-surface-strong" />
                <div className="mt-2 h-3 w-24 rounded-control bg-surface-strong" />
              </div>
            ))}
          </div>
        </div>

        <div className="animate-pulse p-4 motion-reduce:animate-none">
          <div className="h-5 w-48 rounded-control bg-surface-strong" />

          <div className="mt-5 grid gap-px overflow-hidden border border-divider bg-divider sm:grid-cols-2">
            {Array.from({
              length: 6,
            }).map((_, index) => (
              <div key={index} className="h-20 bg-surface p-3">
                <div className="h-3 w-24 rounded-control bg-surface-strong" />

                <div className="mt-3 h-4 w-32 rounded-control bg-surface-strong" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MonitorWorkspace({ user }: MonitorWorkspaceProps) {
  const router = useRouter();

  const requestControllerRef = useRef<AbortController | null>(null);

  const [devicesState, setDevicesState] = useState<DevicesLoadState>({
    status: "loading",
  });

  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null);

  const selectionStorageKey = `simon-selected-device:${user.id}`;

  const filterStorageKey = `simon-vehicle-filter:${user.id}`;

  const devices =
    devicesState.status === "success"
      ? devicesState.data.devices
      : EMPTY_DEVICES;

  const selectedDevice = useMemo(
    () => devices.find((device) => device.id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  const { state: positionState, refresh: refreshPosition } = useVehiclePosition(
    selectedDevice?.id ?? null,
  );

  const persistDeviceSelection = useCallback(
    (deviceId: number) => {
      setSelectedDeviceId(deviceId);

      try {
        window.localStorage.setItem(selectionStorageKey, String(deviceId));
      } catch {
        // La selección continúa funcionando
        // durante la sesión actual.
      }

      const url = new URL(window.location.href);

      url.searchParams.set("vehicle", String(deviceId));

      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    },
    [selectionStorageKey],
  );

  const loadDevices = useCallback(async () => {
    requestControllerRef.current?.abort();

    const abortController = new AbortController();

    requestControllerRef.current = abortController;

    setDevicesState({
      status: "loading",
    });

    try {
      const response = await fetch("/api/devices", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal: abortController.signal,
      });

      const payload: unknown = await response.json().catch(() => null);

      if (response.status === 401) {
        router.replace("/login?reason=session-expired");

        router.refresh();

        return;
      }

      if (!response.ok) {
        const errorPayload = isErrorPayload(payload) ? payload : null;

        setDevicesState({
          status: "error",

          message:
            errorPayload?.error.message ??
            "No fue posible cargar los vehículos.",

          retryable: errorPayload?.error.retryable ?? true,
        });

        return;
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        !("devices" in payload) ||
        !("meta" in payload)
      ) {
        setDevicesState({
          status: "error",
          message: "El servidor devolvió una respuesta inesperada.",
          retryable: true,
        });

        return;
      }

      setDevicesState({
        status: "success",
        data: payload as DevicesResponse,
      });
    } catch (error) {
      const wasAborted = error instanceof Error && error.name === "AbortError";

      if (wasAborted) {
        return;
      }

      setDevicesState({
        status: "error",

        message:
          "No pudimos comunicarnos con la aplicación. Revisa tu conexión y vuelve a intentarlo.",

        retryable: true,
      });
    }
  }, [router]);

  useEffect(() => {
    void loadDevices();

    return () => {
      requestControllerRef.current?.abort();
    };
  }, [loadDevices]);

  /*
   * Resuelve la selección inicial en este orden:
   *
   * 1. Selección actual todavía válida.
   * 2. Parámetro ?vehicle= de la URL.
   * 3. Último vehículo guardado.
   * 4. Primer vehículo de la lista estable.
   */
  useEffect(() => {
    if (devicesState.status !== "success") {
      return;
    }

    if (devices.length === 0) {
      setSelectedDeviceId(null);

      const url = new URL(window.location.href);

      url.searchParams.delete("vehicle");

      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );

      return;
    }

    const currentSelectionIsValid =
      selectedDeviceId !== null &&
      devices.some((device) => device.id === selectedDeviceId);

    if (currentSelectionIsValid) {
      return;
    }

    const url = new URL(window.location.href);

    const urlDeviceId = parseDeviceId(url.searchParams.get("vehicle"));

    let storedDeviceId: number | null = null;

    try {
      storedDeviceId = parseDeviceId(
        window.localStorage.getItem(selectionStorageKey),
      );
    } catch {
      storedDeviceId = null;
    }

    const firstDevice = devices[0];

    if (!firstDevice) {
      return;
    }

    let nextDeviceId: number = firstDevice.id;

    if (
      urlDeviceId !== null &&
      devices.some((device) => device.id === urlDeviceId)
    ) {
      nextDeviceId = urlDeviceId;
    } else if (
      storedDeviceId !== null &&
      devices.some((device) => device.id === storedDeviceId)
    ) {
      nextDeviceId = storedDeviceId;
    }

    persistDeviceSelection(nextDeviceId);
  }, [
    devices,
    devicesState.status,
    persistDeviceSelection,
    selectedDeviceId,
    selectionStorageKey,
  ]);

  return (
    <div className="min-h-dvh bg-app text-foreground">
      <a
        href="#fleet-data-heading"
        className="fixed left-3 top-3 z-50 -translate-y-20 rounded-control bg-foreground px-3 py-2 text-sm font-semibold text-app transition-transform duration-150 ease-out focus:translate-y-0"
      >
        Saltar al monitor
      </a>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {selectedDevice ? `Vehículo seleccionado: ${selectedDevice.name}` : ""}
      </div>

      <header className="border-b border-divider bg-surface">
        <div className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2 sm:px-6">
          <BrandLockup />

          <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
            <FleetConnectionStatus state={devicesState} />

            <div
              aria-hidden="true"
              className="hidden h-6 w-px bg-divider lg:block"
            />

            <div className="hidden max-w-48 lg:block">
              <p className="truncate text-xs font-semibold text-foreground">
                {user.name}
              </p>

              {user.email && (
                <p className="truncate text-xs text-muted">{user.email}</p>
              )}
            </div>

            <ThemeSwitcher />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="p-3 sm:p-4">
        <section
          aria-labelledby="fleet-data-heading"
          className="flex min-h-[calc(100dvh-5.5rem)] flex-col overflow-hidden rounded-panel border border-divider bg-surface lg:h-[calc(100dvh-5.5rem)]"
        >
          <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-divider px-4 py-3">
            <div>
              <h1
                id="fleet-data-heading"
                className="text-base font-semibold text-foreground"
              >
                Estado de la flota
              </h1>

              <p className="mt-0.5 text-xs text-muted">
                Selección y monitoreo de vehículos disponibles.
              </p>
            </div>

            {devicesState.status === "success" && (
              <p className="data-numeric text-xs text-muted">
                Actualizado a las{" "}
                {formatUpdateTime(devicesState.data.meta.fetchedAt)}
              </p>
            )}
          </header>

          {devicesState.status === "loading" && <FleetLoadingState />}

          {devicesState.status === "error" && (
            <div
              role="alert"
              className="flex min-h-64 flex-1 items-center justify-center p-6"
            >
              <div className="max-w-md text-center">
                <ServerOff
                  aria-hidden="true"
                  size={28}
                  strokeWidth={1.6}
                  className="mx-auto text-warning"
                />

                <h2 className="mt-3 text-base font-semibold text-foreground">
                  No pudimos cargar la flota
                </h2>

                <p className="mt-2 text-sm leading-6 text-secondary">
                  {devicesState.message}
                </p>

                {devicesState.retryable && (
                  <button
                    type="button"
                    onClick={() => void loadDevices()}
                    className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-control border border-control bg-surface px-3 text-sm font-medium text-foreground transition-colors duration-150 ease-out hover:border-control-hover hover:bg-surface-subtle"
                  >
                    <RotateCw aria-hidden="true" size={16} strokeWidth={1.8} />
                    Reintentar
                  </button>
                )}
              </div>
            </div>
          )}

          {devicesState.status === "success" && (
            <div className="flex min-h-0 flex-1 flex-col">
              <FleetSummary meta={devicesState.data.meta} />

              {devices.length === 0 ? (
                <div className="flex min-h-40 flex-1 items-center justify-center border-t border-divider p-6">
                  <div className="max-w-md text-center">
                    <Truck
                      aria-hidden="true"
                      size={26}
                      strokeWidth={1.6}
                      className="mx-auto text-muted"
                    />

                    <h2 className="mt-3 text-sm font-semibold text-foreground">
                      No hay vehículos asignados
                    </h2>

                    <p className="mt-1 text-sm leading-6 text-secondary">
                      La cuenta inició sesión correctamente, pero no tiene
                      vehículos disponibles.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid min-h-0 flex-1 border-t border-divider lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)]">
                  <div className="h-136 min-h-0 border-b border-divider lg:h-auto lg:border-b-0 lg:border-r">
                    <VehicleList
                      devices={devices}
                      selectedDeviceId={selectedDeviceId}
                      onSelectDevice={persistDeviceSelection}
                      filterStorageKey={filterStorageKey}
                    />
                  </div>

                  <div className="grid min-h-0 min-w-0 grid-rows-[minmax(28rem,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_20rem] xl:grid-rows-1">
                    <div className="min-h-112 min-w-0 border-b border-divider xl:min-h-0 xl:border-b-0 xl:border-r">
                      <VehicleMapPanel
                        device={selectedDevice}
                        positionState={positionState}
                        onRetry={refreshPosition}
                      />
                    </div>

                    <div className="min-h-0">
                      <SelectedVehiclePanel
                        device={selectedDevice}
                        positionState={positionState}
                        onRetry={refreshPosition}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
