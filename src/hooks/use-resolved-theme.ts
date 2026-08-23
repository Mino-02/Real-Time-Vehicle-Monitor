"use client";

import { useEffect, useState } from "react";

export type ResolvedTheme = "light" | "dark";

function getDocumentTheme(): ResolvedTheme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function useResolvedTheme() {
  const [theme, setTheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    function updateTheme() {
      setTheme(getDocumentTheme());
    }

    updateTheme();

    const observer = new MutationObserver(updateTheme);

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      observer.disconnect();
    };
  }, []);

  return theme;
}
