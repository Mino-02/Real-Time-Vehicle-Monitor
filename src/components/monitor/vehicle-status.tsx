import { Ban, CircleHelp, WifiOff } from "lucide-react";

import type { DeviceSummary } from "@/lib/traccar/types";

type VehicleStatusProps = {
  device: DeviceSummary;
  appearance?: "inline" | "badge";
};

export function VehicleStatus({
  device,
  appearance = "inline",
}: VehicleStatusProps) {
  const status = device.disabled ? "disabled" : device.status;

  const baseClassName =
    appearance === "badge"
      ? "inline-flex min-h-7 items-center gap-1.5 rounded-control border px-2 text-xs font-medium"
      : "inline-flex items-center gap-1.5 text-xs font-medium";

  if (status === "online") {
    return (
      <span
        data-connection-status="online"
        className={`${baseClassName} ${
          appearance === "badge"
            ? "border-success-border bg-success-surface text-success"
            : "text-success"
        }`}
      >
        <span aria-hidden="true" className="connection-online-indicator">
          <span className="connection-online-indicator__pulse" />
          <span className="connection-online-indicator__dot" />
        </span>
        En línea
      </span>
    );
  }

  if (status === "offline") {
    return (
      <span
        data-connection-status="offline"
        className={`${baseClassName} ${
          appearance === "badge"
            ? "border-offline-border bg-offline-surface text-offline"
            : "text-muted"
        }`}
      >
        <WifiOff aria-hidden="true" size={14} strokeWidth={1.8} />
        Fuera de línea
      </span>
    );
  }

  if (status === "disabled") {
    return (
      <span
        data-connection-status="disabled"
        className={`${baseClassName} ${
          appearance === "badge"
            ? "border-divider bg-surface-subtle text-muted"
            : "text-muted"
        }`}
      >
        <Ban aria-hidden="true" size={14} strokeWidth={1.8} />
        Deshabilitado
      </span>
    );
  }

  return (
    <span
      data-connection-status="unknown"
      className={`${baseClassName} ${
        appearance === "badge"
          ? "border-info-border bg-info-surface text-info"
          : "text-info"
      }`}
    >
      <CircleHelp aria-hidden="true" size={14} strokeWidth={1.8} />
      Estado desconocido
    </span>
  );
}
