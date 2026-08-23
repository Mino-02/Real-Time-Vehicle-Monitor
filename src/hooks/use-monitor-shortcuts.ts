"use client";

import { useEffect } from "react";

type UseMonitorShortcutsOptions = {
  enabled?: boolean;

  onFocusSearch: () => void;
  onRefresh: () => void;
  onOpenHelp: () => void;
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return true;
  }

  if (target.isContentEditable) {
    return true;
  }

  return Boolean(target.closest('[contenteditable="true"], [role="textbox"]'));
}

export function useMonitorShortcuts({
  enabled = true,
  onFocusSearch,
  onRefresh,
  onOpenHelp,
}: UseMonitorShortcutsOptions) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat) {
        return;
      }

      /*
       * No interceptamos combinaciones propias
       * del navegador o del sistema operativo.
       */
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      /*
       * Mientras el operador escribe en un campo,
       * las letras y signos conservan su función
       * normal.
       */
      if (isEditableTarget(event.target)) {
        return;
      }

      if (event.key === "/") {
        event.preventDefault();
        onFocusSearch();
        return;
      }

      if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        onRefresh();
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        onOpenHelp();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [enabled, onFocusSearch, onOpenHelp, onRefresh]);
}
