const relativeTimeFormatter = new Intl.RelativeTimeFormat("es", {
  numeric: "auto",
  style: "short",
});

const absoluteDateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "medium",
});

function parseTimestamp(value: string | null): Date | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}

export function formatRelativeTimestamp(
  value: string | null,
  now: number = Date.now(),
): string {
  const date = parseTimestamp(value);

  if (!date) {
    return "Sin actualización";
  }

  const differenceMs = date.getTime() - now;

  const absoluteDifference = Math.abs(differenceMs);

  if (absoluteDifference < 10_000) {
    return "Ahora";
  }

  if (absoluteDifference < 60_000) {
    return relativeTimeFormatter.format(
      Math.round(differenceMs / 1_000),
      "second",
    );
  }

  if (absoluteDifference < 3_600_000) {
    return relativeTimeFormatter.format(
      Math.round(differenceMs / 60_000),
      "minute",
    );
  }

  if (absoluteDifference < 86_400_000) {
    return relativeTimeFormatter.format(
      Math.round(differenceMs / 3_600_000),
      "hour",
    );
  }

  if (absoluteDifference < 2_592_000_000) {
    return relativeTimeFormatter.format(
      Math.round(differenceMs / 86_400_000),
      "day",
    );
  }

  return relativeTimeFormatter.format(
    Math.round(differenceMs / 2_592_000_000),
    "month",
  );
}

export function formatAbsoluteTimestamp(value: string | null): string {
  const date = parseTimestamp(value);

  if (!date) {
    return "Fecha no disponible";
  }

  return absoluteDateTimeFormatter.format(date);
}
