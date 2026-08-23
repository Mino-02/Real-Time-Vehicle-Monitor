import { Route } from "lucide-react";

export function BrandLockup() {
  return (
    <div className="flex min-w-0 shrink-0 items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-control bg-accent text-accent-contrast">
        <Route aria-hidden="true" size={18} strokeWidth={2} />
      </span>

      <div className="flex min-w-0 items-baseline gap-2">
        <span className="shrink-0 text-sm font-bold tracking-[-0.01em] text-foreground">
          SIMON
        </span>

        <span className="hidden truncate text-xs text-muted sm:inline">
          Control de flota
        </span>
      </div>
    </div>
  );
}
