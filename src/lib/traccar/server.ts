import "server-only";

import type {
  DeviceConnectionStatus,
  DeviceSummary,
  SessionUser,
} from "./types";

export const TRACCAR_SESSION_COOKIE = "simon_traccar_session";

const TRACCAR_UPSTREAM_SESSION_COOKIE = "JSESSIONID";

const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

export class TraccarConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TraccarConfigurationError";
  }
}

export class TraccarConnectionError extends Error {
  constructor(public readonly reason: "timeout" | "network") {
    super(
      reason === "timeout"
        ? "La solicitud a Traccar superó el tiempo de espera."
        : "No fue posible conectar con Traccar.",
    );

    this.name = "TraccarConnectionError";
  }
}

export class TraccarInvalidSessionError extends Error {
  constructor() {
    super("El identificador de sesión no es válido.");
    this.name = "TraccarInvalidSessionError";
  }
}

type TraccarRequestOptions = Omit<
  RequestInit,
  "signal" | "cache" | "redirect"
> & {
  sessionId?: string;
  timeoutMs?: number;
};

export type SessionLookupResult =
  | {
      status: "authenticated";
      user: SessionUser;
    }
  | {
      status: "unauthenticated";
    }
  | {
      status: "unavailable";
      reason:
        | "timeout"
        | "network"
        | "upstream"
        | "invalid-response"
        | "configuration";
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nullableString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalizedValue = value.trim();

  return normalizedValue || null;
}

function normalizeDeviceStatus(value: unknown): DeviceConnectionStatus {
  if (typeof value !== "string") {
    return "unknown";
  }

  const normalizedStatus = value.toLowerCase();

  if (normalizedStatus === "online" || normalizedStatus === "offline") {
    return normalizedStatus;
  }

  return "unknown";
}

function isSafeSessionId(sessionId: string): boolean {
  /*
   * Evita caracteres que podrían alterar manualmente
   * el encabezado Cookie.
   */
  return (
    sessionId.length > 0 &&
    sessionId.length <= 512 &&
    !/[\r\n;,]/.test(sessionId)
  );
}

export function getTraccarUrl(path: string): string {
  const configuredBaseUrl = process.env.TRACCAR_BASE_URL?.trim();

  if (!configuredBaseUrl) {
    throw new TraccarConfigurationError(
      "La variable TRACCAR_BASE_URL no está configurada.",
    );
  }

  const normalizedBaseUrl = configuredBaseUrl
    .replace(/\/+$/, "")
    .replace(/\/api$/i, "");

  let baseUrl: URL;

  try {
    baseUrl = new URL(`${normalizedBaseUrl}/`);
  } catch {
    throw new TraccarConfigurationError(
      "TRACCAR_BASE_URL no contiene una URL válida.",
    );
  }

  if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") {
    throw new TraccarConfigurationError(
      "TRACCAR_BASE_URL debe utilizar HTTP o HTTPS.",
    );
  }

  if (process.env.NODE_ENV === "production" && baseUrl.protocol !== "https:") {
    throw new TraccarConfigurationError(
      "TRACCAR_BASE_URL debe utilizar HTTPS en producción.",
    );
  }

  const normalizedPath = path
    .trim()
    .replace(/^\/+/, "")
    .replace(/^api\/+/i, "");

  return new URL(`api/${normalizedPath}`, baseUrl).toString();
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

export async function fetchTraccar(
  path: string,
  options: TraccarRequestOptions = {},
): Promise<Response> {
  const {
    sessionId,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    headers,
    ...requestOptions
  } = options;

  const endpoint = getTraccarUrl(path);
  const requestHeaders = new Headers(headers);

  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  if (sessionId) {
    if (!isSafeSessionId(sessionId)) {
      throw new TraccarInvalidSessionError();
    }

    requestHeaders.set(
      "Cookie",
      `${TRACCAR_UPSTREAM_SESSION_COOKIE}=${sessionId}`,
    );
  }

  const abortController = new AbortController();

  const timeout = setTimeout(() => {
    abortController.abort();
  }, timeoutMs);

  try {
    return await fetch(endpoint, {
      ...requestOptions,
      headers: requestHeaders,
      cache: "no-store",
      redirect: "manual",
      signal: abortController.signal,
    });
  } catch (error) {
    const isAbortError = error instanceof Error && error.name === "AbortError";

    if (isAbortError) {
      throw new TraccarConnectionError("timeout");
    }

    throw new TraccarConnectionError("network");
  } finally {
    clearTimeout(timeout);
  }
}

export function normalizeSessionUser(payload: unknown): SessionUser | null {
  if (!isRecord(payload)) {
    return null;
  }

  if (typeof payload.id !== "number" || !Number.isFinite(payload.id)) {
    return null;
  }

  return {
    id: payload.id,
    name: nullableString(payload.name) ?? "Operador",
    email: nullableString(payload.email) ?? "",
    administrator: payload.administrator === true,
    readOnly: payload.readonly === true,
  };
}

function normalizeDevice(payload: unknown): DeviceSummary | null {
  if (!isRecord(payload)) {
    return null;
  }

  if (typeof payload.id !== "number" || !Number.isFinite(payload.id)) {
    return null;
  }

  const id = payload.id;

  return {
    id,
    name: nullableString(payload.name) ?? `Vehículo ${id}`,
    uniqueId: nullableString(payload.uniqueId) ?? String(id),
    status: normalizeDeviceStatus(payload.status),
    disabled: payload.disabled === true,
    lastUpdate: nullableString(payload.lastUpdate),
    positionId:
      typeof payload.positionId === "number" &&
      Number.isFinite(payload.positionId)
        ? payload.positionId
        : null,
    category: nullableString(payload.category),
    model: nullableString(payload.model),
  };
}

const deviceNameCollator = new Intl.Collator("es", {
  sensitivity: "base",
  numeric: true,
});

export function normalizeDevices(payload: unknown): DeviceSummary[] | null {
  if (!Array.isArray(payload)) {
    return null;
  }

  const devices = payload
    .map(normalizeDevice)
    .filter((device): device is DeviceSummary => device !== null);

  /*
   * La lista queda ordenada por nombre e ID.
   */
  devices.sort((firstDevice, secondDevice) => {
    const nameComparison = deviceNameCollator.compare(
      firstDevice.name,
      secondDevice.name,
    );

    if (nameComparison !== 0) {
      return nameComparison;
    }

    return firstDevice.id - secondDevice.id;
  });

  return devices;
}

export async function getCurrentSession(
  sessionId: string,
): Promise<SessionLookupResult> {
  try {
    const response = await fetchTraccar("session", {
      sessionId,
    });

    if (response.status === 401 || response.status === 404) {
      return {
        status: "unauthenticated",
      };
    }

    if (!response.ok) {
      return {
        status: "unavailable",
        reason: "upstream",
      };
    }

    const payload: unknown = await response.json().catch(() => null);

    const user = normalizeSessionUser(payload);

    if (!user) {
      return {
        status: "unavailable",
        reason: "invalid-response",
      };
    }

    return {
      status: "authenticated",
      user,
    };
  } catch (error) {
    if (error instanceof TraccarInvalidSessionError) {
      return {
        status: "unauthenticated",
      };
    }

    if (error instanceof TraccarConfigurationError) {
      return {
        status: "unavailable",
        reason: "configuration",
      };
    }

    if (error instanceof TraccarConnectionError) {
      return {
        status: "unavailable",
        reason: error.reason,
      };
    }

    return {
      status: "unavailable",
      reason: "upstream",
    };
  }
}
