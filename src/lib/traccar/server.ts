import "server-only";

import type {
  DeviceConnectionStatus,
  DeviceSummary,
  SessionUser,
  VehiclePosition,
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

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsedValue = Number(value);

    if (Number.isFinite(parsedValue)) {
      return parsedValue;
    }
  }

  return null;
}

function nullableBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    if (value === 1) {
      return true;
    }

    if (value === 0) {
      return false;
    }
  }

  if (typeof value === "string") {
    const normalizedValue = value.trim().toLowerCase();

    if (
      normalizedValue === "true" ||
      normalizedValue === "1" ||
      normalizedValue === "on"
    ) {
      return true;
    }

    if (
      normalizedValue === "false" ||
      normalizedValue === "0" ||
      normalizedValue === "off"
    ) {
      return false;
    }
  }

  return null;
}

function nullableDateString(value: unknown): string | null {
  const stringValue = nullableString(value);

  if (!stringValue) {
    return null;
  }

  const timestamp = Date.parse(stringValue);

  if (Number.isNaN(timestamp)) {
    return null;
  }

  return stringValue;
}

function getFirstAttribute(
  attributes: Record<string, unknown>,
  keys: string[],
): unknown {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(attributes, key)) {
      return attributes[key];
    }
  }

  return undefined;
}

function normalizeCourse(value: unknown): number {
  const course = finiteNumber(value) ?? 0;

  return ((course % 360) + 360) % 360;
}

function knotsToKilometersPerHour(knots: number): number {
  return Math.round(knots * 1.852 * 10) / 10;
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

function normalizePosition(payload: unknown): VehiclePosition | null {
  if (!isRecord(payload)) {
    return null;
  }

  const id = finiteNumber(payload.id);
  const deviceId = finiteNumber(payload.deviceId);

  const latitude = finiteNumber(payload.latitude);

  const longitude = finiteNumber(payload.longitude);

  if (id === null || !Number.isSafeInteger(id) || id <= 0) {
    return null;
  }

  if (deviceId === null || !Number.isSafeInteger(deviceId) || deviceId <= 0) {
    return null;
  }

  if (latitude === null || latitude < -90 || latitude > 90) {
    return null;
  }

  if (longitude === null || longitude < -180 || longitude > 180) {
    return null;
  }

  const rawSpeed = finiteNumber(payload.speed) ?? 0;

  const speedKnots = Math.max(0, rawSpeed);

  const attributes = isRecord(payload.attributes) ? payload.attributes : {};

  /*
   * Dependiendo del protocolo y la versión,
   * la batería puede aparecer con nombres
   * ligeramente diferentes.
   */
  const rawBatteryLevel = finiteNumber(
    getFirstAttribute(attributes, ["batteryLevel", "battery", "batt"]),
  );

  const batteryLevel =
    rawBatteryLevel === null
      ? null
      : Math.min(100, Math.max(0, rawBatteryLevel));

  return {
    id,
    deviceId,

    protocol: nullableString(payload.protocol),

    serverTime: nullableDateString(payload.serverTime),

    deviceTime: nullableDateString(payload.deviceTime),

    fixTime:
      nullableDateString(payload.fixTime) ??
      nullableDateString(payload.deviceTime) ??
      nullableDateString(payload.serverTime),

    valid: payload.valid === true,

    latitude,
    longitude,

    altitudeMeters: finiteNumber(payload.altitude),

    accuracyMeters: finiteNumber(payload.accuracy),

    speedKnots,
    speedKph: knotsToKilometersPerHour(speedKnots),

    course: normalizeCourse(payload.course),

    address: nullableString(payload.address),

    telemetry: {
      batteryLevel,

      ignition: nullableBoolean(getFirstAttribute(attributes, ["ignition"])),

      motion: nullableBoolean(getFirstAttribute(attributes, ["motion"])),
    },
  };
}

function getPositionTimestamp(position: VehiclePosition): number {
  const timestamp =
    position.fixTime ?? position.deviceTime ?? position.serverTime;

  if (!timestamp) {
    return 0;
  }

  const parsedTimestamp = Date.parse(timestamp);

  return Number.isNaN(parsedTimestamp) ? 0 : parsedTimestamp;
}

export function normalizePositions(payload: unknown): VehiclePosition[] | null {
  if (!Array.isArray(payload)) {
    return null;
  }

  const positions = payload
    .map(normalizePosition)
    .filter((position): position is VehiclePosition => position !== null);

  positions.sort((firstPosition, secondPosition) => {
    const timeDifference =
      getPositionTimestamp(secondPosition) -
      getPositionTimestamp(firstPosition);

    if (timeDifference !== 0) {
      return timeDifference;
    }

    return secondPosition.id - firstPosition.id;
  });

  return positions;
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
