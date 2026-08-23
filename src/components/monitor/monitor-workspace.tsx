"use client";

import {
  LoaderCircle,
  RotateCw,
  ServerOff,
  Truck,
  TriangleAlert,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { FleetSummary } from "@/components/monitor/fleet-summary";
import { SelectedVehiclePanel } from "@/components/monitor/selected-vehicle-panel";
import { VehicleList } from "@/components/monitor/vehicle-list";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { VehicleMapPanel } from "@/components/map/vehicle-map-panel";
import { useVehiclePosition } from "@/hooks/use-vehicle-position";
import { KeyboardShortcutsDialog } from "@/components/monitor/keyboard-shortcuts-dialog";
import { MonitorSyncControls } from "@/components/monitor/monitor-sync-controls";
import { useFleetDevices } from "@/hooks/use-fleet-devices";
import { useMonitorShortcuts } from "@/hooks/use-monitor-shortcuts";
import {
  MonitorViewSwitcher,
  type MonitorView,
} from "@/components/monitor/monitor-view-switcher";

import { useMediaQuery } from "@/hooks/use-media-query";
import { useCharacterShortcutsPreference } from "@/hooks/use-character-shortcuts-preference";

import type { DeviceSummary, SessionUser } from "@/lib/traccar/types";
import { AccessibilityMenu } from "../accessibility/accessibility-menu";

type MonitorWorkspaceProps = {
  user: SessionUser;
};

const EMPTY_DEVICES: DeviceSummary[] = [];

const updateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function formatUpdateTime(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "No disponible";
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
        className="min-h-0 flex-1 border-t border-divider xl:grid xl:grid-cols-[22rem_minmax(0,1fr)_20rem] 2xl:grid-cols-[24rem_minmax(0,1fr)_22rem]"
      >
        {/* Lista de vehículos */}
        <div className="h-[min(70dvh,44rem)] min-h-128 border-divider p-3 xl:h-auto xl:min-h-0 xl:border-r">
          <div className="animate-pulse space-y-3 motion-reduce:animate-none">
            <div>
              <div className="h-4 w-24 rounded-control bg-surface-strong" />
              <div className="mt-2 h-3 w-44 rounded-control bg-surface-strong" />
            </div>

            <div className="h-10 w-full rounded-control bg-surface-strong" />

            <div className="flex gap-2 overflow-hidden">
              <div className="h-9 w-20 shrink-0 rounded-control bg-surface-strong" />
              <div className="h-9 w-24 shrink-0 rounded-control bg-surface-strong" />
              <div className="h-9 w-24 shrink-0 rounded-control bg-surface-strong" />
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

        {/* Mapa */}
        <div className="hidden min-h-0 min-w-0 flex-col border-divider bg-surface xl:flex xl:border-r">
          {/* Header real del mapa ≈ 48 px */}
          <div className="flex min-h-12 shrink-0 items-center border-b border-divider px-3 py-2">
            <div className="animate-pulse space-y-1.5 motion-reduce:animate-none">
              <div className="h-4 w-20 rounded-control bg-surface-strong" />
              <div className="h-3 w-32 rounded-control bg-surface-strong" />
            </div>
          </div>

          {/* Superficie que ocupará Leaflet */}
          <div className="relative min-h-0 flex-1 overflow-hidden bg-surface-subtle">
            <div className="absolute left-3 top-3 animate-pulse overflow-hidden rounded-control border border-divider bg-surface motion-reduce:animate-none">
              <div className="size-9 border-b border-divider bg-surface-strong" />
              <div className="size-9 bg-surface-strong" />
            </div>

            <div className="absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-4 border-surface bg-surface-strong motion-reduce:animate-none" />

            <div className="absolute bottom-3 right-3 h-5 w-40 animate-pulse rounded-control bg-surface-strong motion-reduce:animate-none" />
          </div>
        </div>

        {/* Detalle del vehículo */}
        <div className="hidden min-h-0 overflow-hidden bg-surface xl:block">
          <div className="animate-pulse motion-reduce:animate-none">
            <div className="border-b border-divider p-4">
              <div className="h-3 w-28 rounded-control bg-surface-strong" />
              <div className="mt-2 h-5 w-36 rounded-control bg-surface-strong" />
              <div className="mt-2 h-3 w-24 rounded-control bg-surface-strong" />
            </div>

            <div className="border-b border-divider p-4">
              <div className="h-3 w-24 rounded-control bg-surface-strong" />
              <div className="mt-3 h-8 w-28 rounded-control bg-surface-strong" />
            </div>

            <div className="grid gap-px bg-divider">
              {Array.from({
                length: 6,
              }).map((_, index) => (
                <div key={index} className="h-16 bg-surface p-3">
                  <div className="h-3 w-24 rounded-control bg-surface-strong" />
                  <div className="mt-2 h-4 w-28 rounded-control bg-surface-strong" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MonitorWorkspace({ user }: MonitorWorkspaceProps) {
  const { state: devicesState, refresh: refreshFleet } = useFleetDevices();

  const [searchFocusRequest, setSearchFocusRequest] = useState(0);

  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null);

  const [freshnessNow, setFreshnessNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setFreshnessNow(Date.now());
    }, 30_000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const selectionStorageKey = `simon-selected-device:${user.id}`;

  const filterStorageKey = `simon-vehicle-filter:${user.id}`;

  const devices =
    devicesState.status === "success"
      ? devicesState.data.devices
      : EMPTY_DEVICES;

  const {
    ready: shortcutsPreferenceReady,
    enabled: characterShortcutsEnabled,
    setEnabled: setCharacterShortcutsEnabled,
  } = useCharacterShortcutsPreference();

  const selectedDevice = useMemo(
    () => devices.find((device) => device.id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId],
  );

  const { state: positionState, refresh: refreshPosition } = useVehiclePosition(
    selectedDevice?.id ?? null,
  );

  const refreshAll = useCallback(() => {
    refreshFleet();
    refreshPosition();
  }, [refreshFleet, refreshPosition]);

  const focusVehicleSearch = useCallback(() => {
    setSearchFocusRequest((currentValue) => currentValue + 1);
  }, []);

  const openShortcutHelp = useCallback(() => {
    setShortcutsOpen(true);
  }, []);

  useMonitorShortcuts({
    enabled:
      shortcutsPreferenceReady && characterShortcutsEnabled && !shortcutsOpen,
    onFocusSearch: focusVehicleSearch,
    onRefresh: refreshAll,
    onOpenHelp: openShortcutHelp,
  });

  const [activeView, setActiveView] = useState<MonitorView>("vehicles");

  const isThreePanelLayout = useMediaQuery("(min-width: 1280px)");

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
    <div className="min-h-dvh bg-app text-foreground xl:flex xl:h-dvh xl:flex-col xl:overflow-hidden">
      <KeyboardShortcutsDialog
        open={shortcutsOpen}
        shortcutsEnabled={characterShortcutsEnabled}
        onOpenChange={setShortcutsOpen}
        onShortcutsEnabledChange={setCharacterShortcutsEnabled}
      />
      <a
        href="#fleet-data-heading"
        className="fixed left-3 top-3 z-50 -translate-y-20 rounded-control bg-foreground px-3 py-2 text-sm font-semibold text-app transition-transform duration-150 ease-out focus:translate-y-0"
      >
        Saltar al monitor
      </a>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {selectedDevice ? `Vehículo seleccionado: ${selectedDevice.name}` : ""}
      </div>

      <header className="shrink-0 border-b border-divider bg-surface">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4 md:flex md:min-h-14 md:px-6">
          <BrandLockup />

          <div className="flex shrink-0 items-center justify-end gap-2 md:ml-auto">
            <MonitorSyncControls
              fleetState={devicesState}
              positionState={positionState}
              shortcutsEnabled={
                shortcutsPreferenceReady && characterShortcutsEnabled
              }
              onRefresh={refreshAll}
              onOpenShortcuts={openShortcutHelp}
            />

            <div
              aria-hidden="true"
              className="hidden h-6 w-px bg-divider xl:block"
            />

            <div className="hidden max-w-48 xl:block">
              <p className="truncate text-xs font-semibold text-foreground">
                {user.name}
              </p>

              {user.email && (
                <p className="truncate text-xs text-muted">{user.email}</p>
              )}
            </div>

            <LogoutButton />
          </div>

          <div className="col-span-2 flex items-center justify-between border-t border-divider pt-2 md:col-auto md:border-t-0 md:pt-0">
            <span className="text-xs font-medium text-muted md:hidden">
              Preferencias
            </span>

            <ThemeSwitcher />
            <AccessibilityMenu />
          </div>
        </div>
      </header>

      <main className="min-w-0 p-2 sm:p-3 xl:min-h-0 xl:flex-1 xl:overflow-hidden xl:p-4">
        <section
          aria-labelledby="fleet-data-heading"
          className="flex min-w-0 flex-col overflow-hidden rounded-panel border border-divider bg-surface xl:h-full xl:min-h-0"
        >
          <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-divider px-4 py-3">
            <div>
              <h1
                id="fleet-data-heading"
                className="text-base font-semibold text-foreground"
                data-focus-target
              >
                Estado de la flota
              </h1>
            </div>

            {devicesState.status === "success" && (
              <p className="data-numeric text-xs text-muted">
                Última actualización ·{" "}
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
                  No se pudieron cargar los vehículos
                </h2>

                <p className="mt-2 text-sm leading-6 text-secondary">
                  {devicesState.message}
                </p>

                {devicesState.retryable && (
                  <button
                    type="button"
                    onClick={refreshFleet}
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

              {devicesState.refreshError && (
                <div
                  role="status"
                  className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-warning-border bg-warning-surface px-4 py-2.5 text-warning"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <TriangleAlert
                      aria-hidden="true"
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0"
                    />

                    <div className="min-w-0">
                      <p className="text-xs font-semibold">
                        No se pudieron actualizar los vehículos
                      </p>
                      <p className="mt-0.5 text-xs leading-5">
                        {devicesState.refreshError.message}
                      </p>
                      Mostrando los últimos datos recibidos.
                    </div>
                  </div>

                  {devicesState.refreshError.retryable && (
                    <button
                      type="button"
                      onClick={refreshFleet}
                      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-control border border-warning-border px-3 text-xs font-semibold transition-colors duration-150 ease-out hover:bg-surface"
                    >
                      <RotateCw
                        aria-hidden="true"
                        size={14}
                        strokeWidth={1.8}
                      />
                      Reintentar
                    </button>
                  )}
                </div>
              )}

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
                      Esta cuenta no tiene vehículos disponibles para
                      monitorear.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="shrink-0 border-y border-divider bg-surface px-2 py-2 xl:hidden">
                    <MonitorViewSwitcher
                      activeView={activeView}
                      vehicleCount={devices.length}
                      onViewChange={setActiveView}
                    />
                  </div>

                  <div className="min-h-0 flex-1 xl:grid xl:grid-cols-[22rem_minmax(0,1fr)_20rem] xl:border-t xl:border-divider 2xl:grid-cols-[24rem_minmax(0,1fr)_22rem]">
                    <div
                      id="monitor-vehicles-panel"
                      className={`h-[min(70dvh,44rem)] min-h-128 xl:block xl:h-auto xl:min-h-0 xl:border-r xl:border-divider ${
                        activeView === "vehicles" ? "block" : "hidden"
                      }`}
                    >
                      <VehicleList
                        devices={devices}
                        selectedDeviceId={selectedDeviceId}
                        selectedPosition={positionState.position}
                        now={freshnessNow}
                        onSelectDevice={persistDeviceSelection}
                        filterStorageKey={filterStorageKey}
                        searchFocusRequest={searchFocusRequest}
                        shortcutsEnabled={
                          shortcutsPreferenceReady && characterShortcutsEnabled
                        }
                      />
                    </div>

                    <div
                      id="monitor-map-panel"
                      className={`h-[min(70dvh,44rem)] min-h-128 min-w-0 xl:block xl:h-auto xl:min-h-0 xl:border-r xl:border-divider ${
                        activeView === "map" ? "block" : "hidden"
                      }`}
                    >
                      <VehicleMapPanel
                        device={selectedDevice}
                        positionState={positionState}
                        onRetry={refreshPosition}
                        isVisible={isThreePanelLayout || activeView === "map"}
                      />
                    </div>

                    <div
                      id="monitor-details-panel"
                      className={`h-[min(70dvh,44rem)] min-h-128 min-w-0 overflow-hidden xl:block xl:h-auto xl:min-h-0 ${
                        activeView === "details" ? "block" : "hidden"
                      }`}
                    >
                      <SelectedVehiclePanel
                        device={selectedDevice}
                        positionState={positionState}
                        onRetry={refreshPosition}
                        now={freshnessNow}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
