const CARDINAL_DIRECTIONS = [
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SO",
  "O",
  "NO",
] as const;

export function formatSpeed(speedKph: number): string {
  return new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 0,
  }).format(speedKph);
}

export function formatCourse(course: number): string {
  const normalizedCourse = ((course % 360) + 360) % 360;

  const directionIndex =
    Math.round(normalizedCourse / 45) % CARDINAL_DIRECTIONS.length;

  return `${Math.round(normalizedCourse)}° ${
    CARDINAL_DIRECTIONS[directionIndex]
  }`;
}

export function formatCoordinate(
  value: number,
  axis: "latitude" | "longitude",
): string {
  const absoluteValue = Math.abs(value).toFixed(5);

  if (axis === "latitude") {
    return `${absoluteValue}° ${value >= 0 ? "N" : "S"}`;
  }

  return `${absoluteValue}° ${value >= 0 ? "E" : "O"}`;
}

export function formatMeters(value: number | null): string {
  if (value === null) {
    return "No reportado";
  }

  return `${new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 0,
  }).format(value)} m`;
}

export function formatBattery(value: number | null): string {
  if (value === null) {
    return "No reportada";
  }

  return `${Math.round(value)} %`;
}
