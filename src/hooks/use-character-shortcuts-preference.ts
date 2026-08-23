"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "simon-character-shortcuts";

type ShortcutPreferenceState = {
  ready: boolean;
  enabled: boolean;
};

export function useCharacterShortcutsPreference() {
  const [state, setState] = useState<ShortcutPreferenceState>({
    ready: false,
    enabled: true,
  });

  useEffect(() => {
    let enabled = true;

    try {
      enabled = window.localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
      /*
       * Si el almacenamiento no está disponible,
       * los atajos continúan activos durante la sesión.
       */
    }

    setState({
      ready: true,
      enabled,
    });
  }, []);

  const setEnabled = useCallback((enabled: boolean) => {
    setState({
      ready: true,
      enabled,
    });

    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    } catch {
      // La preferencia continúa aplicada
      // durante la sesión actual.
    }
  }, []);

  return {
    ready: state.ready,
    enabled: state.enabled,
    setEnabled,
  };
}
