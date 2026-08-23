"use client";

import { useCallback, useEffect, useState } from "react";

type AccessibilityPreferences = {
  reduceMotion: boolean;
  highContrast: boolean;
};

const STORAGE_KEY = "simon-accessibility-preferences";

const DEFAULT_PREFERENCES: AccessibilityPreferences = {
  reduceMotion: false,
  highContrast: false,
};

function applyPreferences(preferences: AccessibilityPreferences) {
  const root = document.documentElement;

  root.dataset.motion = preferences.reduceMotion ? "reduced" : "auto";

  root.dataset.contrast = preferences.highContrast ? "high" : "standard";
}

export function useAccessibilityPreferences() {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);

      if (!stored) {
        applyPreferences(DEFAULT_PREFERENCES);

        return;
      }

      const parsed = JSON.parse(stored);

      const nextPreferences = {
        ...DEFAULT_PREFERENCES,
        ...parsed,
      };

      setPreferences(nextPreferences);

      applyPreferences(nextPreferences);
    } catch {
      applyPreferences(DEFAULT_PREFERENCES);
    }
  }, []);

  const updatePreference = useCallback(
    <Key extends keyof AccessibilityPreferences>(
      key: Key,
      value: AccessibilityPreferences[Key],
    ) => {
      setPreferences((current) => {
        const next = {
          ...current,
          [key]: value,
        };

        applyPreferences(next);

        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // La preferencia continúa
          // activa durante esta sesión.
        }

        return next;
      });
    },
    [],
  );

  const reset = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);

    applyPreferences(DEFAULT_PREFERENCES);

    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Sin acción adicional.
    }
  }, []);

  return {
    preferences,
    updatePreference,
    reset,
  };
}
