import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  fetchTraccar,
  normalizeDevices,
  TRACCAR_SESSION_COOKIE,
  TraccarConfigurationError,
  TraccarConnectionError,
  TraccarInvalidSessionError,
} from "@/lib/traccar/server";

import type {
  ApiErrorCode,
  ApiErrorResponse,
  DevicesResponse,
} from "@/lib/traccar/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  retryable: boolean,
) {
  return NextResponse.json<ApiErrorResponse>(
    {
      error: {
        code,
        message,
        retryable,
      },
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}

function expireSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: TRACCAR_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
}

export async function GET() {
  const cookieStore = await cookies();

  const sessionId = cookieStore.get(TRACCAR_SESSION_COOKIE)?.value;

  if (!sessionId) {
    return errorResponse(
      401,
      "SESSION_REQUIRED",
      "Inicia sesión para consultar los vehículos.",
      false,
    );
  }

  let traccarResponse: Response;

  try {
    traccarResponse = await fetchTraccar("devices?excludeAttributes=true", {
      sessionId,
    });
  } catch (error) {
    if (error instanceof TraccarInvalidSessionError) {
      const response = errorResponse(
        401,
        "SESSION_EXPIRED",
        "Tu sesión ya no es válida. Inicia sesión nuevamente.",
        false,
      );

      expireSessionCookie(response);

      return response;
    }

    if (error instanceof TraccarConfigurationError) {
      return errorResponse(
        500,
        "CONFIGURATION_ERROR",
        "El servidor de seguimiento no está configurado correctamente.",
        false,
      );
    }

    if (error instanceof TraccarConnectionError) {
      if (error.reason === "timeout") {
        return errorResponse(
          504,
          "TRACCAR_TIMEOUT",
          "El servidor de seguimiento está tardando más de lo esperado.",
          true,
        );
      }

      return errorResponse(
        503,
        "TRACCAR_UNAVAILABLE",
        "No pudimos conectar con el servidor de seguimiento.",
        true,
      );
    }

    return errorResponse(
      503,
      "TRACCAR_UNAVAILABLE",
      "No pudimos obtener la información de los vehículos.",
      true,
    );
  }

  if (traccarResponse.status === 401) {
    const response = errorResponse(
      401,
      "SESSION_EXPIRED",
      "Tu sesión venció. Inicia sesión nuevamente.",
      false,
    );

    expireSessionCookie(response);

    return response;
  }

  if (traccarResponse.status === 400 || traccarResponse.status === 403) {
    return errorResponse(
      403,
      "DEVICES_FORBIDDEN",
      "La cuenta no tiene permiso para consultar esta flota.",
      false,
    );
  }

  if (traccarResponse.status === 429) {
    return errorResponse(
      429,
      "RATE_LIMITED",
      "El servidor recibió demasiadas solicitudes. Espera un momento y vuelve a intentarlo.",
      true,
    );
  }

  if (!traccarResponse.ok) {
    return errorResponse(
      503,
      "TRACCAR_UNAVAILABLE",
      "El servidor no pudo entregar la lista de vehículos.",
      true,
    );
  }

  const upstreamPayload: unknown = await traccarResponse
    .json()
    .catch(() => null);

  const devices = normalizeDevices(upstreamPayload);

  if (!devices) {
    return errorResponse(
      502,
      "INVALID_RESPONSE",
      "El servidor devolvió la información en un formato inesperado.",
      true,
    );
  }

  const enabledDevices = devices.filter((device) => !device.disabled);

  const responsePayload: DevicesResponse = {
    devices,
    meta: {
      total: devices.length,

      online: enabledDevices.filter((device) => device.status === "online")
        .length,

      offline: enabledDevices.filter((device) => device.status === "offline")
        .length,

      unknown: enabledDevices.filter((device) => device.status === "unknown")
        .length,

      disabled: devices.filter((device) => device.disabled).length,

      fetchedAt: new Date().toISOString(),
    },
  };

  return NextResponse.json(responsePayload, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
