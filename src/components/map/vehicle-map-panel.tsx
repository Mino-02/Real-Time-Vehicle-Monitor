"use client";

import { LoaderCircle, MapPinOff, RotateCw, ServerOff } from "lucide-react";

import { VehicleMap } from "@/components/map/vehicle-map";

import type { VehiclePositionState } from "@/hooks/use-vehicle-position";
import type { DeviceSummary } from "@/lib/traccar/types";

type VehicleMapPanelProps = {
  device: DeviceSummary | null;
  positionState: VehiclePositionState;
  onRetry: () => void;
  isVisible?: boolean;
};

function MapLoadingState() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex min-h-112 flex-1 items-center justify-center bg-surface-subtle"
    >
      <span className="sr-only">Cargando ubicación y mapa</span>

      <div
        aria-hidden="true"
        className="w-full max-w-md animate-pulse space-y-3 p-6 motion-reduce:animate-none"
      >
        <div className="mx-auto size-10 rounded-full bg-surface-strong" />

        <div className="mx-auto h-4 w-40 rounded-control bg-surface-strong" />

        <div className="mx-auto h-3 w-64 rounded-control bg-surface-strong" />
      </div>
    </div>
  );
}

export function VehicleMapPanel({
  device,
  positionState,
  onRetry,
  isVisible = true,
}: VehicleMapPanelProps) {
  const position = positionState.position;

  return (
    <section
      aria-labelledby="vehicle-map-heading"
      className="flex h-full min-h-112 min-w-0 flex-col bg-surface"
    >
      <header className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-divider px-3 py-2">
        <div className="min-w-0">
          <h2
            id="vehicle-map-heading"
            className="text-sm font-semibold text-foreground"
          >
            Ubicación
          </h2>

          <p className="mt-0.5 truncate text-xs text-muted">
            {device ? device.name : "Sin vehículo seleccionado"}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
          {positionState.isRefreshing && (
            <LoaderCircle
              aria-hidden="true"
              size={14}
              strokeWidth={1.8}
              className="animate-spin motion-reduce:animate-none"
            />
          )}

          <span>
            {positionState.isRefreshing
              ? "Actualizando"
              : positionState.error && position
                ? "Última posición"
                : position
                  ? "Posición disponible"
                  : positionState.status === "empty"
                    ? "Sin posición"
                    : ""}
          </span>
        </div>
      </header>

      {!device && (
        <div className="flex min-h-112 flex-1 items-center justify-center bg-surface-subtle p-6">
          <p className="text-sm text-secondary">
            Selecciona un vehículo para consultar su ubicación.
          </p>
        </div>
      )}

      {device && positionState.status === "loading" && <MapLoadingState />}

      {device && positionState.status === "error" && !position && (
        <div
          role="alert"
          className="flex min-h-112 flex-1 items-center justify-center bg-surface-subtle p-6"
        >
          <div className="max-w-sm text-center">
            <ServerOff
              aria-hidden="true"
              size={28}
              strokeWidth={1.6}
              className="mx-auto text-warning"
            />

            <h3 className="mt-3 text-sm font-semibold text-foreground">
              No se pudo cargar la ubicación
            </h3>

            <p className="mt-2 text-sm leading-6 text-secondary">
              {positionState.error?.message ??
                "No se pudo obtener la ubicación."}
            </p>

            {positionState.error?.retryable && (
              <button
                type="button"
                onClick={onRetry}
                disabled={positionState.isRefreshing}
                aria-busy={positionState.isRefreshing}
                className="focus-inset inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-control border border-warning-border px-3 text-xs font-semibold transition-colors duration-150 ease-out hover:bg-surface disabled:cursor-wait disabled:opacity-70"
              >
                {positionState.isRefreshing ? (
                  <LoaderCircle
                    aria-hidden="true"
                    size={14}
                    strokeWidth={1.8}
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : (
                  <RotateCw aria-hidden="true" size={14} strokeWidth={1.8} />
                )}

                {positionState.isRefreshing ? "Reintentando…" : "Reintentar"}
              </button>
            )}
          </div>
        </div>
      )}

      {device && positionState.status === "empty" && !position && (
        <div className="flex min-h-112 flex-1 items-center justify-center bg-surface-subtle p-6">
          <div className="max-w-sm text-center">
            <MapPinOff
              aria-hidden="true"
              size={28}
              strokeWidth={1.6}
              className="mx-auto text-offline"
            />

            <h3 className="mt-3 text-sm font-semibold text-foreground">
              Sin datos de ubicación
            </h3>

            <p className="mt-2 text-sm leading-6 text-secondary">
              Este vehículo aún no ha reportado una posición GPS.
            </p>

            <button
              type="button"
              onClick={onRetry}
              disabled={positionState.isRefreshing}
              aria-busy={positionState.isRefreshing}
              className="focus-inset inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-control border border-warning-border px-3 text-xs font-semibold transition-colors duration-150 ease-out hover:bg-surface disabled:cursor-wait disabled:opacity-70"
            >
              {positionState.isRefreshing ? (
                <LoaderCircle
                  aria-hidden="true"
                  size={14}
                  strokeWidth={1.8}
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : (
                <RotateCw aria-hidden="true" size={14} strokeWidth={1.8} />
              )}

              {positionState.isRefreshing ? "Reintentando…" : "Reintentar"}
            </button>
          </div>
        </div>
      )}

      {device && position && (
        <>
          {positionState.error && (
            <div
              role="status"
              className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-warning-border bg-warning-surface px-3 py-2.5 text-warning"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold">
                  No se pudo actualizar la ubicación
                </p>

                <p className="mt-0.5 text-xs leading-5">
                  {positionState.error.message}
                </p>
                <p className="mt-0.5 text-xs leading-5">
                  Mostrando la última posición recibida.
                </p>
              </div>

              {positionState.error.retryable && (
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={positionState.isRefreshing}
                  aria-busy={positionState.isRefreshing}
                  className="focus-inset inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-control border border-warning-border px-3 text-xs font-semibold transition-colors duration-150 ease-out hover:bg-surface disabled:cursor-wait disabled:opacity-70"
                >
                  {positionState.isRefreshing ? (
                    <LoaderCircle
                      aria-hidden="true"
                      size={14}
                      strokeWidth={1.8}
                      className="animate-spin motion-reduce:animate-none"
                    />
                  ) : (
                    <RotateCw aria-hidden="true" size={14} strokeWidth={1.8} />
                  )}

                  {positionState.isRefreshing ? "Reintentando…" : "Reintentar"}
                </button>
              )}
            </div>
          )}

          <div className="relative min-h-0 flex-1">
            <VehicleMap
              key={device.id}
              device={device}
              position={position}
              isVisible={isVisible}
            />
          </div>
        </>
      )}
    </section>
  );
}
