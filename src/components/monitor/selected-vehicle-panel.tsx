"use client";

import { MapPin, MapPinOff, MousePointer2 } from "lucide-react";

import { useEffect, useState, type ReactNode } from "react";

import { VehicleStatus } from "@/components/monitor/vehicle-status";

import {
  formatAbsoluteTimestamp,
  formatRelativeTimestamp,
} from "@/lib/formatters/time";

import type { DeviceSummary } from "@/lib/traccar/types";

type SelectedVehiclePanelProps = {
  device: DeviceSummary | null;
};

type DetailItemProps = {
  label: string;
  children: ReactNode;
};

function DetailItem({ label, children }: DetailItemProps) {
  return (
    <div className="min-h-20 bg-surface p-3">
      <dt className="text-xs font-medium text-muted">{label}</dt>

      <dd className="mt-1 text-sm font-medium leading-5 text-foreground">
        {children}
      </dd>
    </div>
  );
}

export function SelectedVehiclePanel({ device }: SelectedVehiclePanelProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  if (!device) {
    return (
      <section
        aria-labelledby="selected-vehicle-heading"
        className="flex h-full min-h-72 items-center justify-center bg-surface p-6"
      >
        <div className="max-w-sm text-center">
          <MousePointer2
            aria-hidden="true"
            size={28}
            strokeWidth={1.6}
            className="mx-auto text-muted"
          />

          <h2
            id="selected-vehicle-heading"
            className="mt-3 text-base font-semibold text-foreground"
          >
            Selecciona un vehículo
          </h2>

          <p className="mt-2 text-sm leading-6 text-secondary">
            El detalle y la ubicación de la unidad aparecerán en esta región.
          </p>
        </div>
      </section>
    );
  }

  const absoluteLastUpdate = formatAbsoluteTimestamp(device.lastUpdate);

  return (
    <section
      aria-labelledby="selected-vehicle-heading"
      className="h-full overflow-y-auto bg-surface"
    >
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-divider px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-muted">
            Vehículo seleccionado
          </p>

          <h2
            id="selected-vehicle-heading"
            className="mt-1 truncate text-lg font-semibold tracking-[-0.015em] text-foreground"
          >
            {device.name}
          </h2>
        </div>

        <VehicleStatus device={device} appearance="badge" />
      </header>

      <div className="p-4">
        <dl className="grid gap-px overflow-hidden rounded-panel border border-divider bg-divider sm:grid-cols-2">
          <DetailItem label="Identificador">
            <span className="data-numeric">{device.uniqueId}</span>
          </DetailItem>

          <DetailItem label="ID interno">
            <span className="data-numeric">#{device.id}</span>
          </DetailItem>

          <DetailItem label="Modelo">
            {device.model ?? "No registrado"}
          </DetailItem>

          <DetailItem label="Categoría">
            {device.category ?? "No registrada"}
          </DetailItem>

          <DetailItem label="Última actualización">
            {device.lastUpdate ? (
              <span className="flex flex-col gap-0.5">
                <time
                  dateTime={device.lastUpdate}
                  title={absoluteLastUpdate}
                  className="data-numeric"
                >
                  {formatRelativeTimestamp(device.lastUpdate, now)}
                </time>

                <span className="data-numeric text-xs font-normal text-muted">
                  {absoluteLastUpdate}
                </span>
              </span>
            ) : (
              "Sin actualización"
            )}
          </DetailItem>

          <DetailItem label="Posición">
            {device.positionId !== null ? "Disponible" : "No reportada"}
          </DetailItem>
        </dl>

        <section
          aria-labelledby="location-availability-heading"
          className="mt-4 border border-divider bg-surface-subtle p-4"
        >
          <div className="flex items-start gap-3">
            {device.positionId !== null ? (
              <MapPin
                aria-hidden="true"
                size={20}
                strokeWidth={1.7}
                className="mt-0.5 shrink-0 text-secondary"
              />
            ) : (
              <MapPinOff
                aria-hidden="true"
                size={20}
                strokeWidth={1.7}
                className="mt-0.5 shrink-0 text-offline"
              />
            )}

            <div>
              <h3
                id="location-availability-heading"
                className="text-sm font-semibold text-foreground"
              >
                {device.positionId !== null
                  ? "Última posición disponible"
                  : "Sin posición reportada"}
              </h3>

              <p className="mt-1 max-w-xl text-sm leading-6 text-secondary">
                {device.positionId !== null
                  ? "El dispositivo tiene una última posición asociada y está listo para mostrarla en el mapa."
                  : "Traccar todavía no reporta una posición asociada a este vehículo."}
              </p>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
