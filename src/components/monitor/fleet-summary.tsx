import {
  Ban,
  CircleHelp,
  Radio,
  Truck,
  WifiOff,
  type LucideIcon,
} from "lucide-react";

import type { FleetMeta } from "@/lib/traccar/types";

type FleetSummaryProps = {
  meta: FleetMeta;
};

type FleetMetric = {
  label: string;
  value: number;
  icon: LucideIcon;
  iconClassName: string;
};

export function FleetSummary({ meta }: FleetSummaryProps) {
  const metrics: FleetMetric[] = [
    {
      label: "Vehículos",
      value: meta.total,
      icon: Truck,
      iconClassName: "text-secondary",
    },
    {
      label: "En línea",
      value: meta.online,
      icon: Radio,
      iconClassName: "text-secondary",
    },
    {
      label: "Sin conexión",
      value: meta.offline,
      icon: WifiOff,
      iconClassName: "text-offline",
    },
    {
      label: "Conexión desconocida",
      value: meta.unknown,
      icon: CircleHelp,
      iconClassName: "text-info",
    },
    {
      label: "Deshabilitados",
      value: meta.disabled,
      icon: Ban,
      iconClassName: "text-muted",
    },
  ];

  return (
    <dl className="grid shrink-0 grid-cols-2 gap-px bg-divider md:grid-cols-5">
      {metrics.map(({ label, value, icon: Icon, iconClassName }, index) => (
        <div
          key={label}
          className={`min-h-20 bg-surface px-3 py-3 sm:px-4 ${
            index === 0 ? "col-span-2 md:col-span-1" : ""
          }`}
        >
          <dt className="flex items-center gap-2 text-xs font-medium text-muted">
            <Icon
              aria-hidden="true"
              size={15}
              strokeWidth={1.8}
              className={iconClassName}
            />

            <span>{label}</span>
          </dt>

          <dd className="data-numeric mt-1.5 text-2xl font-semibold tracking-tight text-foreground">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
