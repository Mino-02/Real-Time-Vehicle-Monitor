"use client";

import { List, MapPinned, PanelRight, type LucideIcon } from "lucide-react";

export type MonitorView = "vehicles" | "map" | "details";

type MonitorViewSwitcherProps = {
  activeView: MonitorView;

  vehicleCount: number;

  onViewChange: (view: MonitorView) => void;
};

type ViewOption = {
  value: MonitorView;
  label: string;
  icon: LucideIcon;
  controls: string;
};

const VIEW_OPTIONS: ViewOption[] = [
  {
    value: "vehicles",
    label: "Vehículos",
    icon: List,
    controls: "monitor-vehicles-panel",
  },
  {
    value: "map",
    label: "Mapa",
    icon: MapPinned,
    controls: "monitor-map-panel",
  },
  {
    value: "details",
    label: "Detalle",
    icon: PanelRight,
    controls: "monitor-details-panel",
  },
];

export function MonitorViewSwitcher({
  activeView,
  vehicleCount,
  onViewChange,
}: MonitorViewSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Vista del monitor"
      className="grid grid-cols-3 gap-1 rounded-control border border-divider bg-surface-subtle p-1"
    >
      {VIEW_OPTIONS.map(({ value, label, icon: Icon, controls }) => {
        const isActive = activeView === value;

        return (
          <button
            key={value}
            type="button"
            aria-pressed={isActive}
            aria-controls={controls}
            onClick={() => onViewChange(value)}
            className={`focus-inset inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-sm border px-2 text-xs font-medium transition-colors duration-150 ease-out ${
              isActive
                ? "border-accent-content bg-accent-soft text-accent-content"
                : "border-transparent text-secondary hover:bg-surface hover:text-foreground"
            }`}
          >
            <Icon
              aria-hidden="true"
              size={16}
              strokeWidth={1.8}
              className="shrink-0"
            />

            <span className="truncate">{label}</span>

            {value === "vehicles" && (
              <span
                className={`data-numeric hidden rounded-sm px-1.5 py-0.5 text-[11px] sm:inline ${
                  isActive
                    ? "bg-surface text-accent-content"
                    : "bg-surface-strong text-muted"
                }`}
              >
                {vehicleCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
