"use client";

import { RefreshCw, Search, X } from "lucide-react";

import { useEffect, useRef } from "react";

type KeyboardShortcutsDialogProps = {
  open: boolean;
  shortcutsEnabled: boolean;
  onOpenChange: (open: boolean) => void;
  onShortcutsEnabledChange: (enabled: boolean) => void;
};

const shortcuts = [
  {
    keys: ["/"],
    icon: Search,
    title: "Buscar vehículos",
    description: "Mueve el foco directamente al campo de búsqueda.",
  },
  {
    keys: ["R"],
    icon: RefreshCw,
    title: "Actualizar datos",
    description: "Actualiza la flota y la posición del vehículo seleccionado.",
  },
  {
    keys: ["?"],
    icon: null,
    title: "Mostrar esta ayuda",
    description: "Abre el resumen de atajos disponibles.",
  },
] as const;

export function KeyboardShortcutsDialog({
  open,
  shortcutsEnabled,
  onOpenChange,
  onShortcutsEnabledChange,
}: KeyboardShortcutsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

      if (!dialog.open) {
        dialog.showModal();
      }

      window.requestAnimationFrame(() => {
        closeButtonRef.current?.focus();
      });

      return;
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function restorePreviousFocus() {
    window.requestAnimationFrame(() => {
      previousFocusRef.current?.focus();
    });
  }

  function closeDialog() {
    onOpenChange(false);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="keyboard-shortcuts-heading"
      aria-describedby="keyboard-shortcuts-description"
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      onClose={() => {
        onOpenChange(false);
        restorePreviousFocus();
      }}
      onClick={(event) => {
        /*
         * Clic en el backdrop nativo.
         */
        if (event.target === event.currentTarget) {
          closeDialog();
        }
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%-2rem))] overflow-y-auto rounded-panel border border-border-default bg-surface p-0 text-foreground shadow-overlay backdrop:bg-black/50"
    >
      <header className="flex min-h-14 items-center justify-between gap-4 border-b border-divider px-4 py-3">
        <div>
          <h2
            id="keyboard-shortcuts-heading"
            className="text-base font-semibold text-foreground"
          >
            Atajos de teclado
          </h2>

          <p
            id="keyboard-shortcuts-description"
            className="mt-0.5 text-xs text-muted"
          >
            Disponibles cuando el foco no está dentro de un campo.
          </p>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          aria-label="Cerrar ayuda de atajos"
          title="Cerrar"
          onClick={closeDialog}
          className="grid size-10 shrink-0 place-items-center rounded-control text-muted transition-colors duration-150 ease-out hover:bg-surface-subtle hover:text-foreground"
        >
          <X aria-hidden="true" size={18} strokeWidth={1.8} />
        </button>
      </header>

      <div className="p-4">
        <label className="mb-4 flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-panel border border-divider bg-surface-subtle p-3">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">
              Atajos de una tecla
            </span>

            <span
              id="character-shortcuts-description"
              className="mt-0.5 block text-xs leading-5 text-secondary"
            >
              Permite utilizar /, R y ? cuando el foco no está dentro de un
              campo.
            </span>
          </span>

          <input
            type="checkbox"
            checked={shortcutsEnabled}
            aria-describedby="character-shortcuts-description"
            onChange={(event) => onShortcutsEnabledChange(event.target.checked)}
            className="size-5 shrink-0 accent-accent-content"
          />
        </label>
        <dl className="divide-y divide-divider border-y border-divider">
          {shortcuts.map(({ keys, icon: Icon, title, description }) => (
            <div
              key={title}
              className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4 py-3"
            >
              <dt className="flex items-center gap-1.5">
                {Icon && (
                  <Icon
                    aria-hidden="true"
                    size={15}
                    strokeWidth={1.8}
                    className="text-muted"
                  />
                )}

                {keys.map((key) => (
                  <kbd
                    key={key}
                    className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-sm border border-control bg-surface-subtle px-1.5 font-mono text-xs font-semibold text-foreground shadow-[inset_0_-1px_0_var(--border-default)]"
                  >
                    {key}
                  </kbd>
                ))}
              </dt>

              <dd>
                <p className="text-sm font-semibold text-foreground">{title}</p>

                <p className="mt-0.5 text-xs leading-5 text-secondary">
                  {description}
                </p>
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-4 text-xs leading-5 text-muted">
          Dentro de la lista puedes usar las flechas, Inicio, Fin, Page Up y
          Page Down. Enter o Espacio seleccionan el vehículo.
        </p>
      </div>
    </dialog>
  );
}
