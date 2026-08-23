import { Ban, CircleHelp, Radio, WifiOff, type LucideIcon } from "lucide-react";

import type { DeviceSummary } from "@/lib/traccar/types";

import {
  getVehicleOperationalStatus,
  type VehicleOperationalStatus,
} from "@/lib/vehicles/view";

type VehicleStatusAppearance = "inline" | "badge";

type VehicleStatusProps = {
  device: DeviceSummary;
  appearance?: VehicleStatusAppearance;
};

type StatusConfiguration = {
  label: string;
  icon: LucideIcon;
  inlineClassName: string;
  badgeClassName: string;
};

const STATUS_CONFIGURATION: Record<
  VehicleOperationalStatus,
  StatusConfiguration
> = {
  online: {
    label: "En línea",
    icon: Radio,
    inlineClassName: "text-normal",

    badgeClassName: "border-normal-border bg-normal-surface text-normal",
  },

  offline: {
    label: "Sin conexión",
    icon: WifiOff,
    inlineClassName: "text-offline",

    badgeClassName: "border-offline-border bg-offline-surface text-offline",
  },

  unknown: {
    label: "Desconocido",
    icon: CircleHelp,
    inlineClassName: "text-info",

    badgeClassName: "border-info-border bg-info-surface text-info",
  },

  disabled: {
    label: "Deshabilitado",
    icon: Ban,
    inlineClassName: "text-offline",

    badgeClassName: "border-offline-border bg-offline-surface text-offline",
  },
};

export function VehicleStatus({
  device,
  appearance = "inline",
}: VehicleStatusProps) {
  const status = getVehicleOperationalStatus(device);

  const configuration = STATUS_CONFIGURATION[status];

  const Icon = configuration.icon;

  if (appearance === "badge") {
    return (
      <span
        className={`inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-control border px-2 text-xs font-medium ${configuration.badgeClassName}`}
      >
        <Icon aria-hidden="true" size={14} strokeWidth={1.8} />

        <span>{configuration.label}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${configuration.inlineClassName}`}
    >
      <Icon aria-hidden="true" size={14} strokeWidth={1.8} />

      <span>{configuration.label}</span>
    </span>
  );
}
