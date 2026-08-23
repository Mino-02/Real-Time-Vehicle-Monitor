export type DeviceConnectionStatus = "online" | "offline" | "unknown";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  administrator: boolean;
  readOnly: boolean;
};

export type DeviceSummary = {
  id: number;
  name: string;
  uniqueId: string;
  status: DeviceConnectionStatus;
  disabled: boolean;
  lastUpdate: string | null;
  positionId: number | null;
  category: string | null;
  model: string | null;
};

export type FleetMeta = {
  total: number;
  online: number;
  offline: number;
  unknown: number;
  disabled: number;
  fetchedAt: string;
};

export type DevicesResponse = {
  devices: DeviceSummary[];
  meta: FleetMeta;
};

export type ApiErrorCode =
  | "INVALID_REQUEST"
  | "INVALID_CREDENTIALS"
  | "SESSION_REQUIRED"
  | "SESSION_EXPIRED"
  | "SESSION_ERROR"
  | "DEVICES_FORBIDDEN"
  | "RATE_LIMITED"
  | "TRACCAR_TIMEOUT"
  | "TRACCAR_UNAVAILABLE"
  | "INVALID_RESPONSE"
  | "CONFIGURATION_ERROR";

export type ApiErrorResponse = {
  error: {
    code: ApiErrorCode;
    message: string;
    retryable: boolean;
  };
};
