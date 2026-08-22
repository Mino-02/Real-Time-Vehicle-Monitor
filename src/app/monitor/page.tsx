import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { TRACCAR_SESSION_COOKIE } from "@/lib/traccar/server";

export default async function MonitorPage() {
  const cookieStore = await cookies();

  const session = cookieStore.get(TRACCAR_SESSION_COOKIE);

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-dvh bg-app text-foreground">
      <header className="h-14 border-b border-divider bg-surface">
        <div className="flex h-full items-center justify-between px-4 sm:px-6">
          <BrandLockup />
          <ThemeSwitcher />
        </div>
      </header>

      <main className="p-4 sm:p-6">
        <section className="mx-auto max-w-5xl overflow-hidden rounded-panel border border-divider bg-surface">
          <header className="border-b border-divider px-4 py-3">
            <p className="text-xs font-medium text-muted">
              Monitor de vehículos
            </p>

            <h1 className="mt-1 text-lg font-semibold text-foreground">
              Sesión iniciada
            </h1>
          </header>

          <div className="p-4">
            <p className="max-w-2xl text-sm leading-6 text-secondary">
              La autenticación está funcionando. En la siguiente fase esta
              región se convertirá en el monitor operacional integrado: estado
              global, mapa, excepciones y lista de vehículos.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
