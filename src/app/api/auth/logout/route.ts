import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { fetchTraccar, TRACCAR_SESSION_COOKIE } from "@/lib/traccar/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

export async function POST() {
  const cookieStore = await cookies();

  const sessionId = cookieStore.get(TRACCAR_SESSION_COOKIE)?.value;

  /*
   * Intentamos cerrar también la sesión remota.
   * No permitimos que una caída de Traccar impida
   * cerrar la sesión local.
   */
  if (sessionId) {
    try {
      await fetchTraccar("session", {
        method: "DELETE",
        sessionId,
        timeoutMs: 5_000,
      });
    } catch {}
  }

  const response = new NextResponse(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });

  expireSessionCookie(response);

  return response;
}
