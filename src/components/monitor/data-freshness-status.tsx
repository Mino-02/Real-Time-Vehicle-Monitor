import {
  CircleAlert,
  CircleHelp,
  Clock3,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import {
  formatAbsoluteTimestamp,
  formatRelativeTimestamp,
} from "@/lib/formatters/time";

import {
  getDataFreshness,
  getDataFreshnessLabel,
  type DataFreshness,
} from "@/lib/vehicles/freshness";

type DataFreshnessStatusProps = {
  timestamp: string | null;
  now?: number;

  appearance?: "inline" | "badge";
  content?: "age" | "label";
};

type FreshnessConfiguration = {
  icon: LucideIcon;
  inlineClassName: string;
  badgeClassName: string;
};

const FRESHNESS_CONFIGURATION: Record<DataFreshness, FreshnessConfiguration> = {
  current: {
    icon: Clock3,

    /*
     * Dato normal: tratamiento neutral.
     */
    inlineClassName: "text-muted",

    badgeClassName: "border-divider bg-surface-subtle text-secondary",
  },

  delayed: {
    icon: Clock3,
    inlineClassName: "text-info",

    badgeClassName: "border-info-border bg-info-surface text-info",
  },

  stale: {
    icon: TriangleAlert,
    inlineClassName: "text-warning",

    badgeClassName: "border-warning-border bg-warning-surface text-warning",
  },

  expired: {
    icon: CircleAlert,
    inlineClassName: "text-critical",

    badgeClassName: "border-critical-border bg-critical-surface text-critical",
  },

  unavailable: {
    icon: CircleHelp,
    inlineClassName: "text-offline",

    badgeClassName: "border-offline-border bg-offline-surface text-offline",
  },
};

export function DataFreshnessStatus({
  timestamp,
  now = Date.now(),
  appearance = "inline",
  content = "age",
}: DataFreshnessStatusProps) {
  const freshness = getDataFreshness(timestamp, now);

  const label = getDataFreshnessLabel(freshness);

  const relativeTime = formatRelativeTimestamp(timestamp, now);

  const absoluteTime = formatAbsoluteTimestamp(timestamp);

  const configuration = FRESHNESS_CONFIGURATION[freshness];

  const Icon = configuration.icon;

  const visibleText =
    content === "label"
      ? label
      : freshness === "current"
        ? relativeTime
        : freshness === "unavailable"
          ? label
          : `${label} · ${relativeTime}`;

  const accessibleLabel =
    freshness === "unavailable"
      ? "Sin fecha de actualización"
      : `${label}. ${relativeTime}. ${absoluteTime}`;

  if (appearance === "badge") {
    return (
      <span
        aria-label={accessibleLabel}
        title={accessibleLabel}
        className={`inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-control border px-2 text-xs font-medium ${configuration.badgeClassName}`}
      >
        <Icon aria-hidden="true" size={14} strokeWidth={1.8} />

        <span>{visibleText}</span>
      </span>
    );
  }

  return (
    <span
      aria-label={accessibleLabel}
      title={accessibleLabel}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${configuration.inlineClassName}`}
    >
      <Icon aria-hidden="true" size={13} strokeWidth={1.8} />

      <span className="data-numeric">{visibleText}</span>
    </span>
  );
}
