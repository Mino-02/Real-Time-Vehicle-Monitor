"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";

type ThemePreference = "light" | "dark" | "system";

type ThemeOption = {
  value: ThemePreference;
  label: string;
  icon: LucideIcon;
};

const STORAGE_KEY = "simon-theme";

const themeOptions: ThemeOption[] = [
  {
    value: "light",
    label: "Claro",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Oscuro",
    icon: Moon,
  },
  {
    value: "system",
    label: "Sistema",
    icon: Monitor,
  },
];

function isThemePreference(
  value: string | null | undefined,
): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function applyTheme(preference: ThemePreference) {
  const systemPrefersDark = window.matchMedia(
    "(prefers-color-scheme: dark)",
  ).matches;

  const resolvedTheme =
    preference === "dark" || (preference === "system" && systemPrefersDark)
      ? "dark"
      : "light";

  const root = document.documentElement;

  root.classList.toggle("dark", resolvedTheme === "dark");

  root.dataset.themePreference = preference;
  root.style.colorScheme = resolvedTheme;
}

export function ThemeSwitcher() {
  const [preference, setPreference] = useState<ThemePreference>("system");

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const storedPreference = window.localStorage.getItem(STORAGE_KEY);

    const documentPreference = document.documentElement.dataset.themePreference;

    const initialPreference = isThemePreference(storedPreference)
      ? storedPreference
      : isThemePreference(documentPreference)
        ? documentPreference
        : "system";

    setPreference(initialPreference);
    applyTheme(initialPreference);
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || preference !== "system") {
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    function handleSystemThemeChange() {
      applyTheme("system");
    }

    mediaQuery.addEventListener("change", handleSystemThemeChange);

    return () => {
      mediaQuery.removeEventListener("change", handleSystemThemeChange);
    };
  }, [mounted, preference]);

  function selectTheme(nextTheme: ThemePreference) {
    setPreference(nextTheme);
    applyTheme(nextTheme);

    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {}
  }

  return (
    <div
      role="group"
      aria-label="Apariencia de la interfaz"
      className="flex shrink-0 items-center gap-2 me-2"
    >
      <span className="hidden text-xs font-medium text-muted sm:inline">
        Tema
      </span>

      <div className="inline-flex h-10 items-center gap-0.5 rounded-control border border-divider bg-surface-subtle p-0.5">
        {themeOptions.map(({ value, label, icon: Icon }) => {
          const isActive = mounted && preference === value;

          return (
            <button
              key={value}
              type="button"
              aria-label={`Usar tema ${label.toLowerCase()}`}
              aria-pressed={isActive}
              title={label}
              data-active={isActive ? "true" : "false"}
              onClick={() => selectTheme(value)}
              className="grid size-9 place-items-center rounded-sm border border-transparent text-muted transition-[background-color,border-color,color] duration-150 ease-out hover:bg-surface hover:text-foreground data-[active=true]:border-accent-content data-[active=true]:bg-accent-soft data-[active=true]:text-accent-content"
            >
              <Icon size={16} strokeWidth={1.8} />

              <span className="sr-only">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
