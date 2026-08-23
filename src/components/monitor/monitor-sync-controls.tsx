"use client";

import {
  CircleAlert,
  Keyboard,
  LoaderCircle,
  RefreshCw,
  Truck,
  type LucideIcon,
} from "lucide-react";

import type { FleetDevicesState } from "@/hooks/use-fleet-devices";
import type { VehiclePositionState } from "@/hooks/use-vehicle-position";

type MonitorSyncControlsProps = {
  fleetState: FleetDevicesState;
  positionState: VehiclePositionState;
  shortcutsEnabled: boolean;
  onRefresh: () => void;
  onOpenShortcuts: () => void;
};

export function MonitorSyncControls({
  fleetState,
  positionState,
  shortcutsEnabled,
  onRefresh,
  onOpenShortcuts,
}: MonitorSyncControlsProps) {
  const fleetRefreshError =
    fleetState.status === "success" ? fleetState.refreshError : null;

  const hasUpdateWarning = Boolean(fleetRefreshError || positionState.error);

  const isRefreshing =
    fleetState.status === "loading" ||
    (fleetState.status === "success" && fleetState.isRefreshing) ||
    positionState.status === "loading" ||
    positionState.isRefreshing;

  let StatusIcon: LucideIcon = Truck;

  let statusLabel = "Preparando datos";

  let statusClassName = "text-secondary";

  if (hasUpdateWarning) {
    StatusIcon = CircleAlert;
    statusLabel = "Actualización incompleta";
    statusClassName = "text-warning";
  } else if (isRefreshing) {
    StatusIcon = LoaderCircle;
    statusLabel = "Actualizando datos";
    statusClassName = "text-secondary";
  } else if (fleetState.status === "error") {
    StatusIcon = CircleAlert;
    statusLabel = "Datos de flota no disponibles";
    statusClassName = "text-warning";
  } else if (fleetState.status === "success") {
    StatusIcon = Truck;

    statusLabel = `${fleetState.data.meta.total} vehículos`;

    statusClassName = "text-secondary";
  }

  return (
    <div className="flex items-center gap-2">
      <div
        aria-label={statusLabel}
        title={statusLabel}
        className={`hidden min-w-36 items-center gap-2 text-xs font-medium xl:flex ${statusClassName}`}
      >
        <StatusIcon
          aria-hidden="true"
          size={15}
          strokeWidth={1.8}
          className={
            isRefreshing && !hasUpdateWarning
              ? "animate-spin motion-reduce:animate-none"
              : ""
          }
        />

        <span>{statusLabel}</span>
      </div>

      <button
        type="button"
        aria-label="Actualizar vehículos y ubicación"
        aria-keyshortcuts={shortcutsEnabled ? "r" : undefined}
        title="Actualizar datos (R)"
        onClick={onRefresh}
        className="grid size-10 place-items-center rounded-control border border-control bg-surface text-secondary transition-colors duration-150 ease-out hover:border-control-hover hover:bg-surface-subtle hover:text-foreground"
      >
        <RefreshCw
          aria-hidden="true"
          size={17}
          strokeWidth={1.8}
          className={
            isRefreshing ? "animate-spin motion-reduce:animate-none" : ""
          }
        />
      </button>

      <button
        type="button"
        aria-label="Mostrar atajos de teclado"
        aria-keyshortcuts={shortcutsEnabled ? "?" : undefined}
        title="Atajos de teclado (?)"
        onClick={onOpenShortcuts}
        className="grid size-10 place-items-center rounded-control border border-control bg-surface text-secondary transition-colors duration-150 ease-out hover:border-control-hover hover:bg-surface-subtle hover:text-foreground"
      >
        <Keyboard aria-hidden="true" size={17} strokeWidth={1.8} />
      </button>
    </div>
  );
}
