import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  fetchTraccar,
  normalizePositions,
  TRACCAR_SESSION_COOKIE,
  TraccarConfigurationError,
  TraccarConnectionError,
  TraccarInvalidSessionError,
} from "@/lib/traccar/server";

import type {
  ApiErrorCode,
  ApiErrorResponse,
  PositionResponse,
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

function parseDeviceId(value: string | null): number | null {
  if (!value) {
    return null;
  }

  const parsedValue = Number(value);

  if (!Number.isSafeInteger(parsedValue) || parsedValue <= 0) {
    return null;
  }

  return parsedValue;
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);

  const deviceId = parseDeviceId(requestUrl.searchParams.get("deviceId"));

  if (deviceId === null) {
    return errorResponse(
      400,
      "INVALID_REQUEST",
      "El identificador del vehículo no es válido.",
      false,
    );
  }

  const cookieStore = await cookies();

  const sessionId = cookieStore.get(TRACCAR_SESSION_COOKIE)?.value;

  if (!sessionId) {
    return errorResponse(
      401,
      "SESSION_REQUIRED",
      "Inicia sesión para consultar la posición.",
      false,
    );
  }

  let traccarResponse: Response;

  try {
    /*
     * Sin parámetros, Traccar devuelve la última
     * posición conocida de los dispositivos
     * disponibles para el usuario.
     */
    traccarResponse = await fetchTraccar("positions", {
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
          "El servidor está tardando más de lo esperado en responder.",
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
      "No fue posible consultar la posición del vehículo.",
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
      "POSITION_FORBIDDEN",
      "La cuenta no tiene permiso para consultar esta posición.",
      false,
    );
  }

  if (traccarResponse.status === 429) {
    return errorResponse(
      429,
      "RATE_LIMITED",
      "El servidor recibió demasiadas solicitudes. La consulta se reintentará.",
      true,
    );
  }

  if (!traccarResponse.ok) {
    return errorResponse(
      503,
      "TRACCAR_UNAVAILABLE",
      "El servidor no pudo entregar la posición actual.",
      true,
    );
  }

  const upstreamPayload: unknown = await traccarResponse
    .json()
    .catch(() => null);

  const positions = normalizePositions(upstreamPayload);

  if (!positions) {
    return errorResponse(
      502,
      "INVALID_RESPONSE",
      "El servidor devolvió la posición en un formato inesperado.",
      true,
    );
  }

  const position =
    positions.find(
      (currentPosition) => currentPosition.deviceId === deviceId,
    ) ?? null;

  const payload: PositionResponse = {
    position,
    fetchedAt: new Date().toISOString(),
  };

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
