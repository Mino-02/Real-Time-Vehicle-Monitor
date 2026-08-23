"use client";

import { CircleAlert, LoaderCircle, RotateCw } from "lucide-react";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { VehicleStatus } from "@/components/monitor/vehicle-status";

import type { VehiclePositionState } from "@/hooks/use-vehicle-position";

import {
  formatBattery,
  formatCoordinate,
  formatCourse,
  formatMeters,
  formatSpeed,
} from "@/lib/formatters/position";

import {
  formatAbsoluteTimestamp,
  formatRelativeTimestamp,
} from "@/lib/formatters/time";

import type { DeviceSummary, VehiclePosition } from "@/lib/traccar/types";

import { DataFreshnessStatus } from "@/components/monitor/data-freshness-status";

type SelectedVehiclePanelProps = {
  device: DeviceSummary | null;
  positionState: VehiclePositionState;
  onRetry: () => void;
};

type DetailItemProps = {
  label: string;
  children: ReactNode;
};

function DetailItem({ label, children }: DetailItemProps) {
  return (
    <div className="min-h-16 bg-surface p-3">
      <dt className="text-xs font-medium text-muted">{label}</dt>

      <dd className="mt-1 min-w-0 wrap-break-word text-sm font-medium leading-5 text-foreground">
        {children}
      </dd>
    </div>
  );
}

function booleanTelemetryLabel(
  value: boolean | null,
  positiveLabel: string,
  negativeLabel: string,
): string {
  if (value === null) {
    return "No reportado";
  }

  return value ? positiveLabel : negativeLabel;
}

function PositionSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse space-y-3 p-4 motion-reduce:animate-none"
    >
      <div className="h-24 rounded-panel bg-surface-subtle" />

      <div className="grid grid-cols-1 gap-px overflow-hidden border border-divider bg-divider sm:grid-cols-2 xl:grid-cols-1">
        {Array.from({
          length: 8,
        }).map((_, index) => (
          <div key={index} className="h-16 bg-surface p-3">
            <div className="h-3 w-20 rounded-control bg-surface-strong" />

            <div className="mt-2 h-4 w-24 rounded-control bg-surface-strong" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SelectedVehiclePanel({
  device,
  positionState,
  onRetry,
}: SelectedVehiclePanelProps) {
  const [now, setNow] = useState(() => Date.now());

  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const previousPositionRef = useRef<{
    deviceId: number;
    speedKph: number;
  } | null>(null);

  const position = positionState.position;

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  /*
   * Evita anunciar cada actualización de ocho
   * segundos. Solo anuncia la primera posición o
   * un cambio de velocidad significativo.
   */
  useEffect(() => {
    if (!device || !position) {
      previousPositionRef.current = null;

      return;
    }

    const previousPosition = previousPositionRef.current;

    if (!previousPosition || previousPosition.deviceId !== position.deviceId) {
      setLiveAnnouncement(
        `Datos de ${device.name} cargados. Velocidad ${formatSpeed(
          position.speedKph,
        )} kilómetros por hora.`,
      );
    } else if (Math.abs(previousPosition.speedKph - position.speedKph) >= 5) {
      setLiveAnnouncement(
        `${device.name} actualizó su velocidad a ${formatSpeed(
          position.speedKph,
        )} kilómetros por hora.`,
      );
    }

    previousPositionRef.current = {
      deviceId: position.deviceId,
      speedKph: position.speedKph,
    };
  }, [device, position]);

  if (!device) {
    return (
      <section className="flex h-full min-h-64 items-center justify-center bg-surface p-6">
        <p className="text-center text-sm text-secondary">
          Selecciona un vehículo para consultar su estado.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="selected-vehicle-heading"
      className="h-full overflow-y-auto bg-surface"
    >
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      <header className="border-b border-divider px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-[0.06em] text-muted">
          Vehículo seleccionado
        </p>

        <div className="mt-1 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="selected-vehicle-heading"
              className="truncate text-base font-semibold text-foreground"
            >
              {device.name}
            </h2>

            <p className="data-numeric mt-0.5 truncate text-xs text-muted">
              {device.uniqueId}
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-1.5">
            <VehicleStatus device={device} appearance="badge" />

            {position && (
              <DataFreshnessStatus
                timestamp={position.fixTime}
                now={now}
                appearance="badge"
                content="label"
              />
            )}
          </div>
        </div>
      </header>

      {positionState.status === "loading" && <PositionSkeleton />}

      {positionState.error && position && (
        <div
          role="status"
          className="border-b border-warning-border bg-warning-surface px-4 py-3 text-warning"
        >
          <div className="flex items-start gap-2">
            <CircleAlert
              aria-hidden="true"
              size={16}
              strokeWidth={1.8}
              className="mt-0.5 shrink-0"
            />

            <div>
              <p className="text-xs font-semibold">
                Mostrando la última posición disponible
              </p>

              <p className="mt-1 text-xs leading-5">
                {positionState.error.message}
              </p>
            </div>
          </div>
        </div>
      )}

      {positionState.status === "error" && !position && (
        <div role="alert" className="p-4">
          <div className="border border-warning-border bg-warning-surface p-3 text-warning">
            <p className="text-sm font-semibold">Datos no disponibles</p>

            <p className="mt-1 text-xs leading-5">
              {positionState.error?.message ??
                "No fue posible consultar la telemetría."}
            </p>

            {positionState.error?.retryable && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-3 inline-flex h-9 items-center gap-2 rounded-control border border-warning-border px-3 text-xs font-semibold hover:bg-surface"
              >
                <RotateCw aria-hidden="true" size={14} strokeWidth={1.8} />
                Reintentar
              </button>
            )}
          </div>
        </div>
      )}

      {positionState.status === "empty" && !position && (
        <div className="p-4">
          <div className="border border-divider bg-surface-subtle p-3">
            <p className="text-sm font-semibold text-foreground">
              Sin telemetría
            </p>

            <p className="mt-1 text-xs leading-5 text-secondary">
              El dispositivo todavía no ha reportado ubicación, velocidad ni
              rumbo.
            </p>
          </div>

          <dl className="mt-4 grid gap-px overflow-hidden border border-divider bg-divider sm:grid-cols-2 xl:grid-cols-1">
            <DetailItem label="Modelo">
              {device.model ?? "No registrado"}
            </DetailItem>

            <DetailItem label="Categoría">
              {device.category ?? "No registrada"}
            </DetailItem>

            <DetailItem label="ID interno">
              <span className="data-numeric">#{device.id}</span>
            </DetailItem>
          </dl>
        </div>
      )}

      {position && (
        <>
          <div className="border-b border-divider p-4">
            <dl>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <dt className="text-xs font-medium text-muted">
                    Velocidad actual
                  </dt>

                  <dd className="mt-1 flex items-baseline gap-1.5 text-foreground">
                    <span
                      key={`speed-${position.id}`}
                      className="data-numeric live-data-value text-3xl font-semibold tracking-[-0.04em]"
                    >
                      {formatSpeed(position.speedKph)}
                    </span>

                    <span className="text-sm font-medium text-secondary">
                      km/h
                    </span>
                  </dd>
                </div>

                {positionState.isRefreshing && (
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <LoaderCircle
                      aria-hidden="true"
                      size={14}
                      strokeWidth={1.8}
                      className="animate-spin motion-reduce:animate-none"
                    />
                    Actualizando
                  </span>
                )}
              </div>
            </dl>
          </div>

          {!position.valid && (
            <div
              role="status"
              className="border-b border-warning-border bg-warning-surface px-4 py-3 text-warning"
            >
              <div className="flex items-start gap-2">
                <CircleAlert
                  aria-hidden="true"
                  size={16}
                  strokeWidth={1.8}
                  className="mt-0.5 shrink-0"
                />

                <p className="text-xs leading-5">
                  El dispositivo marcó esta posición como no válida. Puede
                  representar una lectura GPS incompleta.
                </p>
              </div>
            </div>
          )}

          <div className="p-4">
            <dl className="grid gap-px overflow-hidden border border-divider bg-divider sm:grid-cols-2 xl:grid-cols-1">
              <DetailItem label="Última posición">
                <span className="flex flex-col gap-0.5">
                  <time
                    dateTime={position.fixTime ?? undefined}
                    title={formatAbsoluteTimestamp(position.fixTime)}
                    className="data-numeric"
                  >
                    {formatRelativeTimestamp(position.fixTime, now)}
                  </time>

                  <span className="data-numeric text-xs font-normal text-muted">
                    {formatAbsoluteTimestamp(position.fixTime)}
                  </span>
                </span>
              </DetailItem>

              <DetailItem label="Rumbo">
                <span
                  key={`course-${position.id}`}
                  className="data-numeric live-data-value"
                >
                  {formatCourse(position.course)}
                </span>
              </DetailItem>

              <DetailItem label="Latitud">
                <span className="data-numeric">
                  {formatCoordinate(position.latitude, "latitude")}
                </span>
              </DetailItem>

              <DetailItem label="Longitud">
                <span className="data-numeric">
                  {formatCoordinate(position.longitude, "longitude")}
                </span>
              </DetailItem>

              <DetailItem label="Batería">
                <span
                  key={`battery-${position.id}`}
                  className="data-numeric live-data-value"
                >
                  {formatBattery(position.telemetry.batteryLevel)}
                </span>
              </DetailItem>

              <DetailItem label="Movimiento">
                {booleanTelemetryLabel(
                  position.telemetry.motion,
                  "En movimiento",
                  "Detenido",
                )}
              </DetailItem>

              <DetailItem label="Encendido">
                {booleanTelemetryLabel(
                  position.telemetry.ignition,
                  "Encendido",
                  "Apagado",
                )}
              </DetailItem>

              <DetailItem label="Precisión GPS">
                <span className="data-numeric">
                  {formatMeters(position.accuracyMeters)}
                </span>
              </DetailItem>

              <DetailItem label="Altitud">
                <span className="data-numeric">
                  {formatMeters(position.altitudeMeters)}
                </span>
              </DetailItem>

              <DetailItem label="Protocolo">
                {position.protocol ?? "No reportado"}
              </DetailItem>
            </dl>

            {position.address && (
              <div className="mt-3 border border-divider bg-surface-subtle p-3">
                <p className="text-xs font-medium text-muted">
                  Dirección aproximada
                </p>

                <p className="mt-1 break-words text-sm leading-6 text-foreground">
                  {position.address}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
