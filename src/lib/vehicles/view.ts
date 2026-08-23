import type { DeviceSummary } from "@/lib/traccar/types";

export type VehicleOperationalStatus =
  | "online"
  | "offline"
  | "unknown"
  | "disabled";

export type VehicleFilter = "all" | VehicleOperationalStatus;

export type VehicleFilterCounts = Record<VehicleFilter, number>;

const VALID_VEHICLE_FILTERS = new Set<VehicleFilter>([
  "all",
  "online",
  "offline",
  "unknown",
  "disabled",
]);

export function isVehicleFilter(
  value: string | null | undefined,
): value is VehicleFilter {
  return (
    typeof value === "string" &&
    VALID_VEHICLE_FILTERS.has(value as VehicleFilter)
  );
}

/**
 * El estado administrativo "disabled" prevalece
 * sobre la conectividad reportada por Traccar.
 */
export function getVehicleOperationalStatus(
  device: DeviceSummary,
): VehicleOperationalStatus {
  if (device.disabled) {
    return "disabled";
  }

  return device.status;
}

export function normalizeVehicleSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CO")
    .trim();
}

export function getVehicleSearchText(device: DeviceSummary): string {
  const searchableValues = [
    device.name,
    device.uniqueId,
    device.model,
    device.category,
  ].filter(
    (value): value is string =>
      typeof value === "string" && value.trim().length > 0,
  );

  return normalizeVehicleSearch(searchableValues.join(" "));
}

export function matchesVehicleFilter(
  device: DeviceSummary,
  filter: VehicleFilter,
): boolean {
  if (filter === "all") {
    return true;
  }

  return getVehicleOperationalStatus(device) === filter;
}

export function getVehicleFilterCounts(
  devices: DeviceSummary[],
): VehicleFilterCounts {
  const counts: VehicleFilterCounts = {
    all: devices.length,
    online: 0,
    offline: 0,
    unknown: 0,
    disabled: 0,
  };

  for (const device of devices) {
    const status = getVehicleOperationalStatus(device);

    counts[status] += 1;
  }

  return counts;
}
