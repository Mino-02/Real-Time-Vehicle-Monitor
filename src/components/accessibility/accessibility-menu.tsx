"use client";

import { PersonStanding, RotateCcw } from "lucide-react";

import { useEffect, useRef, useState } from "react";

import { useAccessibilityPreferences } from "@/hooks/use-accessibility-preferences";

export function AccessibilityMenu() {
  const [open, setOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);

  const { preferences, updatePreference, reset } =
    useAccessibilityPreferences();

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;

      if (target instanceof Node && !containerRef.current?.contains(target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      event.preventDefault();

      setOpen(false);

      buttonRef.current?.focus();
    }

    document.addEventListener("pointerdown", handlePointerDown);

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);

      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="accessibility-preferences"
        aria-label={
          open
            ? "Cerrar opciones de accesibilidad"
            : "Abrir opciones de accesibilidad"
        }
        title="Opciones de accesibilidad"
        onClick={() => setOpen((current) => !current)}
        className="inline-flex size-10 items-center justify-center rounded-control border border-control bg-surface text-secondary transition-colors hover:border-control-hover hover:bg-surface-subtle hover:text-foreground"
      >
        <PersonStanding aria-hidden="true" size={18} strokeWidth={1.8} />
      </button>

      {open && (
        <div
          id="accessibility-preferences"
          role="region"
          aria-labelledby="accessibility-preferences-heading"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-1300 w-[min(21rem,calc(100vw-1rem))] rounded-panel border border-border-default bg-surface p-4 shadow-overlay"
        >
          <div className="mb-4">
            <h2
              id="accessibility-preferences-heading"
              className="text-sm font-semibold text-foreground"
            >
              Accesibilidad
            </h2>

            <p className="mt-1 text-xs leading-5 text-muted">
              Ajusta la presentación sin modificar los datos operacionales.
            </p>
          </div>

          <fieldset className="space-y-1">
            <legend className="sr-only">Preferencias de accesibilidad</legend>

            <PreferenceCheckbox
              label="Reducir animaciones"
              description="Reduce transiciones y evita el movimiento animado del marcador."
              checked={preferences.reduceMotion}
              onChange={(checked) => updatePreference("reduceMotion", checked)}
            />

            <PreferenceCheckbox
              label="Contraste reforzado"
              description="Aumenta el contraste de texto, controles y bordes."
              checked={preferences.highContrast}
              onChange={(checked) => updatePreference("highContrast", checked)}
            />
          </fieldset>

          <div className="mt-4 border-t border-divider pt-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-9 items-center gap-2 rounded-control px-2 text-xs font-semibold text-secondary hover:bg-surface-subtle hover:text-foreground"
            >
              <RotateCcw aria-hidden="true" size={14} />
              Restablecer ajustes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

type PreferenceCheckboxProps = {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

function PreferenceCheckbox({
  label,
  description,
  checked,
  onChange,
}: PreferenceCheckboxProps) {
  return (
    <label className="flex min-h-16 cursor-pointer items-start gap-3 rounded-control p-2 hover:bg-surface-subtle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 size-5 shrink-0 accent-accent-content"
      />

      <span>
        <span className="block text-sm font-medium text-foreground">
          {label}
        </span>

        <span className="mt-0.5 block text-xs leading-5 text-muted">
          {description}
        </span>
      </span>
    </label>
  );
}
