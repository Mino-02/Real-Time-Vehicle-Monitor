import { RotateCw, ServerOff } from "lucide-react";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { LogoutButton } from "@/components/auth/logout-button";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { MonitorWorkspace } from "@/components/monitor/monitor-workspace";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";

import {
  getCurrentSession,
  TRACCAR_SESSION_COOKIE,
} from "@/lib/traccar/server";
import { AccessibilityMenu } from "@/components/accessibility/accessibility-menu";

function SessionValidationError() {
  return (
    <div className="min-h-dvh bg-app text-foreground">
      <header className="border-b border-divider bg-surface">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <BrandLockup />

          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <AccessibilityMenu />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center p-5">
        <section
          role="alert"
          aria-labelledby="session-error-heading"
          className="w-full max-w-lg rounded-panel border border-divider bg-surface"
        >
          <div className="border-b border-divider px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted">
              Estado de conexión
            </p>
          </div>

          <div className="p-6">
            <ServerOff
              aria-hidden="true"
              size={28}
              strokeWidth={1.6}
              className="text-warning"
            />

            <h1
              id="session-error-heading"
              className="mt-4 text-lg font-semibold text-foreground"
            >
              No pudimos validar la sesión
            </h1>

            <p className="mt-2 text-sm leading-6 text-secondary">
              El servidor de seguimiento no respondió correctamente. Tu interfaz
              permanece disponible para que puedas reintentar o cerrar la
              sesión.
            </p>

            <a
              href="/monitor"
              className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-control bg-accent px-4 text-sm font-semibold text-accent-contrast transition-colors duration-150 ease-out hover:bg-accent-hover"
            >
              <RotateCw aria-hidden="true" size={16} strokeWidth={1.8} />
              Reintentar conexión
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}

export default async function MonitorPage() {
  const cookieStore = await cookies();

  const sessionId = cookieStore.get(TRACCAR_SESSION_COOKIE)?.value;

  if (!sessionId) {
    redirect("/login");
  }

  const sessionResult = await getCurrentSession(sessionId);

  if (sessionResult.status === "unauthenticated") {
    redirect("/login?reason=session-expired");
  }

  if (sessionResult.status === "unavailable") {
    return <SessionValidationError />;
  }

  return <MonitorWorkspace user={sessionResult.user} />;
}
