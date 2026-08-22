import { NextResponse } from "next/server";
import {
  extractCookieValue,
  getTraccarUrl,
  TRACCAR_SESSION_COOKIE,
} from "@/lib/traccar/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REQUEST_TIMEOUT_MS = 10_000;

type LoginRequestBody = {
  email?: unknown;
  password?: unknown;
};

type ApiErrorCode =
  | "INVALID_REQUEST"
  | "INVALID_CREDENTIALS"
  | "RATE_LIMITED"
  | "TRACCAR_TIMEOUT"
  | "TRACCAR_UNAVAILABLE"
  | "SESSION_ERROR"
  | "CONFIGURATION_ERROR";

function errorResponse(status: number, code: ApiErrorCode, message: string) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
      },
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function POST(request: Request) {
  let body: LoginRequestBody;

  try {
    body = (await request.json()) as LoginRequestBody;
  } catch {
    return errorResponse(
      400,
      "INVALID_REQUEST",
      "La solicitud no tiene un formato válido.",
    );
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";

  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return errorResponse(
      400,
      "INVALID_REQUEST",
      "Ingresa tu usuario y contraseña.",
    );
  }

  if (email.length > 254 || password.length > 256) {
    return errorResponse(
      400,
      "INVALID_REQUEST",
      "Las credenciales tienen una longitud no válida.",
    );
  }

  let sessionEndpoint: string;

  try {
    sessionEndpoint = getTraccarUrl("api/session");
  } catch {
    return errorResponse(
      500,
      "CONFIGURATION_ERROR",
      "El servidor de seguimiento no está configurado correctamente.",
    );
  }

  const abortController = new AbortController();

  const timeout = setTimeout(() => {
    abortController.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    const formBody = new URLSearchParams({
      email,
      password,
    });

    const traccarResponse = await fetch(sessionEndpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: formBody.toString(),
      cache: "no-store",
      redirect: "manual",
      signal: abortController.signal,
    });

    if (traccarResponse.status === 401) {
      return errorResponse(
        401,
        "INVALID_CREDENTIALS",
        "Las credenciales no coinciden. Revísalas y vuelve a intentarlo.",
      );
    }

    if (traccarResponse.status === 429) {
      return errorResponse(
        429,
        "RATE_LIMITED",
        "Se realizaron varios intentos seguidos. Espera un momento y vuelve a intentarlo.",
      );
    }

    if (!traccarResponse.ok) {
      return errorResponse(
        503,
        "TRACCAR_UNAVAILABLE",
        "El servidor de seguimiento no está disponible en este momento. Tu información no se perdió.",
      );
    }

    const setCookieHeader = traccarResponse.headers.get("set-cookie");

    const traccarSessionId = extractCookieValue(setCookieHeader, "JSESSIONID");

    if (!traccarSessionId) {
      return errorResponse(
        502,
        "SESSION_ERROR",
        "El servidor respondió, pero no fue posible establecer una sesión segura.",
      );
    }

    const upstreamUser: unknown = await traccarResponse
      .json()
      .catch(() => null);

    if (!upstreamUser || typeof upstreamUser !== "object") {
      return errorResponse(
        502,
        "SESSION_ERROR",
        "El servidor devolvió una respuesta inesperada.",
      );
    }

    const userRecord = upstreamUser as Record<string, unknown>;

    if (typeof userRecord.id !== "number") {
      return errorResponse(
        502,
        "SESSION_ERROR",
        "No fue posible verificar la identidad del usuario.",
      );
    }

    /*
     * No reenviamos todo el objeto de Traccar.
     * El cliente solamente recibe datos mínimos de identidad.
     */
    const safeUser = {
      id: userRecord.id,
      name: typeof userRecord.name === "string" ? userRecord.name : email,
      email: typeof userRecord.email === "string" ? userRecord.email : email,
    };

    const response = NextResponse.json(
      {
        user: safeUser,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );

    response.cookies.set({
      name: TRACCAR_SESSION_COOKIE,
      value: traccarSessionId,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return response;
  } catch (error) {
    const isAbortError = error instanceof Error && error.name === "AbortError";

    if (isAbortError) {
      return errorResponse(
        504,
        "TRACCAR_TIMEOUT",
        "El sistema de seguimiento está tardando más de lo esperado. Inténtalo nuevamente.",
      );
    }

    return errorResponse(
      503,
      "TRACCAR_UNAVAILABLE",
      "No pudimos conectar con el servidor de seguimiento. Revisa tu conexión o vuelve a intentarlo.",
    );
  } finally {
    clearTimeout(timeout);
  }
}
