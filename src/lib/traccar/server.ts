import "server-only";

export const TRACCAR_SESSION_COOKIE = "simon_traccar_session";

export function getTraccarUrl(path: string): string {
  const configuredBaseUrl = process.env.TRACCAR_BASE_URL?.trim();

  if (!configuredBaseUrl) {
    throw new Error("La variable TRACCAR_BASE_URL no está configurada.");
  }

  const normalizedBaseUrl = configuredBaseUrl
    .replace(/\/api\/?$/i, "")
    .replace(/\/+$/, "");

  const baseUrl = new URL(`${normalizedBaseUrl}/`);

  if (!["http:", "https:"].includes(baseUrl.protocol)) {
    throw new Error("TRACCAR_BASE_URL debe usar HTTP o HTTPS.");
  }

  if (process.env.NODE_ENV === "production" && baseUrl.protocol !== "https:") {
    throw new Error("TRACCAR_BASE_URL debe usar HTTPS en producción.");
  }

  const normalizedPath = path.replace(/^\/+/, "");

  return new URL(normalizedPath, baseUrl).toString();
}

export function extractCookieValue(
  setCookieHeader: string | null,
  cookieName: string,
): string | null {
  if (!setCookieHeader) {
    return null;
  }

  const escapedCookieName = cookieName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const pattern = new RegExp(
    `(?:^|,\\s*|;\\s*)${escapedCookieName}=([^;,\\s]+)`,
    "i",
  );

  return setCookieHeader.match(pattern)?.[1] ?? null;
}
