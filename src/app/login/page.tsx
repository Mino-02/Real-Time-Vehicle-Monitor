import type { Metadata } from "next";
import { Clock3, Keyboard, ListFilter, type LucideIcon } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { AccessibilityMenu } from "@/components/accessibility/accessibility-menu";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

type ProductPrinciple = {
  icon: LucideIcon;
  term: string;
  description: string;
};

const productPrinciples: ProductPrinciple[] = [
  {
    icon: ListFilter,
    term: "Prioridad",
    description:
      "Las excepciones operativas aparecen antes que el volumen total.",
  },
  {
    icon: Clock3,
    term: "Recencia",
    description: "Cada estado se interpreta junto con la antigüedad del dato.",
  },
  {
    icon: Keyboard,
    term: "Acceso",
    description:
      "Las tareas esenciales pueden completarse utilizando el teclado.",
  },
];

type LoginPageProps = {
  searchParams: Promise<{
    reason?: string | string[];
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedSearchParams = await searchParams;

  const rawReason = resolvedSearchParams.reason;

  const reason = Array.isArray(rawReason) ? rawReason[0] : rawReason;

  const sessionExpired = reason === "session-expired";
  return (
    <div className="min-h-dvh bg-app text-foreground">
      <a
        href="#login-form"
        className="fixed left-3 top-3 z-50 -translate-y-20 rounded-control bg-foreground px-3 py-2 text-sm font-semibold text-app transition-transform duration-150 ease-out focus:translate-y-0"
      >
        Saltar al formulario
      </a>

      <header className="h-14 border-b border-divider bg-surface">
        <div className="flex h-full items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
          <BrandLockup />
          <ThemeSwitcher />
          <AccessibilityMenu />
        </div>
      </header>

      <main className="grid min-h-[calc(100dvh-3.5rem)] lg:grid-cols-[minmax(0,1fr)_28rem] xl:grid-cols-[minmax(0,1fr)_30rem]">
        <section
          aria-labelledby="product-context-heading"
          className="hidden border-r border-divider bg-app lg:flex lg:items-center"
        >
          <div className="w-full max-w-3xl px-10 py-12 xl:px-16">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
              Monitor operacional
            </p>

            <p
              id="product-context-heading"
              className="mt-3 max-w-xl text-3xl font-semibold tracking-[-0.035em] text-foreground"
            >
              Supervisión de flota con énfasis en las situaciones que requieren
              intervención.
            </p>

            <p className="mt-4 max-w-xl text-base leading-7 text-secondary">
              Una interfaz estable para consultar ubicación, conectividad y
              estado de los vehículos durante turnos prolongados.
            </p>

            <dl className="mt-10 divide-y divide-divider border-y border-divider">
              {productPrinciples.map(({ icon: Icon, term, description }) => (
                <div
                  key={term}
                  className="grid grid-cols-[1.25rem_7.5rem_minmax(0,1fr)] items-start gap-4 py-4"
                >
                  <Icon
                    aria-hidden="true"
                    size={18}
                    strokeWidth={1.7}
                    className="mt-0.5 text-muted"
                  />

                  <dt className="text-sm font-semibold text-foreground">
                    {term}
                  </dt>

                  <dd className="text-sm leading-6 text-secondary">
                    {description}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="mt-6 max-w-xl text-sm leading-6 text-muted">
              La operación normal permanece visualmente tranquila. Las
              excepciones reciben mayor prominencia según su prioridad.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="login-heading"
          className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-surface px-4 py-8 sm:px-8 sm:py-10 lg:min-h-0"
        >
          <div className="w-full max-w-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
              Acceso de operador
            </p>

            <h1
              id="login-heading"
              className="mt-2 text-2xl font-semibold tracking-tight text-foreground"
            >
              Iniciar sesión
            </h1>

            <p className="mt-2 text-sm leading-6 text-secondary">
              Utiliza una cuenta habilitada en el servidor de seguimiento.
            </p>

            {sessionExpired && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-control border border-info-border bg-info-surface p-3 text-info"
              >
                <Clock3
                  aria-hidden="true"
                  size={17}
                  strokeWidth={1.8}
                  className="mt-0.5 shrink-0"
                />

                <div>
                  <p className="text-sm font-semibold">La sesión finalizó</p>

                  <p className="mt-0.5 text-xs leading-5">
                    Por seguridad, inicia sesión nuevamente para continuar con
                    el monitor.
                  </p>
                </div>
              </div>
            )}

            <div className={sessionExpired ? "mt-4" : "mt-6"}>
              <LoginForm />
            </div>

            <div className="mt-6 border-t border-divider pt-4">
              <p className="text-xs leading-5 text-muted">
                Acceso exclusivo para personal autorizado. La disponibilidad del
                entorno de demostración se verifica al iniciar la sesión.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
