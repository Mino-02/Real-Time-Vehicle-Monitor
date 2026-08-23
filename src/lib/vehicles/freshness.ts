export type DataFreshness =
  | "current"
  | "delayed"
  | "stale"
  | "expired"
  | "unavailable";

/*
 * Estos valores están calibrados para la demostración,
 * donde el simulador reporta aproximadamente cada 8 s.
 *
 * En producción deberían depender de la frecuencia
 * esperada de cada tipo de dispositivo o flota.
 */
export const DATA_FRESHNESS_THRESHOLDS = {
  currentMaxAgeMs: 30_000,
  delayedMaxAgeMs: 2 * 60_000,
  staleMaxAgeMs: 10 * 60_000,
} as const;

function parseTimestamp(value: string | null): number | null {
  if (!value) {
    return null;
  }

  const timestamp = Date.parse(value);

  if (Number.isNaN(timestamp)) {
    return null;
  }

  return timestamp;
}

export function getDataAgeMs(
  timestamp: string | null,
  now: number = Date.now(),
): number | null {
  const parsedTimestamp = parseTimestamp(timestamp);

  if (parsedTimestamp === null) {
    return null;
  }

  /*
   * Un reloj ligeramente adelantado no debería
   * producir una edad negativa.
   */
  return Math.max(0, now - parsedTimestamp);
}

export function getDataFreshness(
  timestamp: string | null,
  now: number = Date.now(),
): DataFreshness {
  const ageMs = getDataAgeMs(timestamp, now);

  if (ageMs === null) {
    return "unavailable";
  }

  if (ageMs <= DATA_FRESHNESS_THRESHOLDS.currentMaxAgeMs) {
    return "current";
  }

  if (ageMs <= DATA_FRESHNESS_THRESHOLDS.delayedMaxAgeMs) {
    return "delayed";
  }

  if (ageMs <= DATA_FRESHNESS_THRESHOLDS.staleMaxAgeMs) {
    return "stale";
  }

  return "expired";
}

export function getDataFreshnessLabel(freshness: DataFreshness): string {
  switch (freshness) {
    case "current":
      return "Datos actualizados";

    case "delayed":
      return "Datos retrasados";

    case "stale":
      return "Datos desactualizados";

    case "expired":
      return "Sin datos recientes";

    case "unavailable":
      return "Sin datos";
  }
}
