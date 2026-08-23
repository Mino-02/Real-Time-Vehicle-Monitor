import { AccessibilityMenu } from "@/components/accessibility/accessibility-menu";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";

export default function MonitorLoading() {
  return (
    <div aria-busy="true" className="min-h-dvh bg-app text-foreground">
      <span className="sr-only">Validando sesión y preparando el monitor</span>

      <header className="border-b border-divider bg-surface">
        <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <BrandLockup />
          <ThemeSwitcher />
          <AccessibilityMenu />
        </div>
      </header>

      <main className="p-4 sm:p-6">
        <section className="mx-auto max-w-6xl overflow-hidden rounded-panel border border-divider bg-surface">
          <header className="flex min-h-14 items-center border-b border-divider px-4 py-3">
            <div
              aria-hidden="true"
              className="animate-pulse space-y-2 motion-reduce:animate-none"
            >
              <div className="h-4 w-32 rounded-control bg-surface-strong" />
              <div className="h-3 w-64 rounded-control bg-surface-strong" />
            </div>
          </header>

          <div
            aria-hidden="true"
            className="animate-pulse p-4 motion-reduce:animate-none"
          >
            <div className="grid grid-cols-2 gap-px overflow-hidden border border-divider bg-divider md:grid-cols-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-24 bg-surface p-4">
                  <div className="h-3 w-20 rounded-control bg-surface-strong" />
                  <div className="mt-3 h-6 w-12 rounded-control bg-surface-strong" />
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
