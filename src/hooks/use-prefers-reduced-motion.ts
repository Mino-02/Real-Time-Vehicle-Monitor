"use client";

import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(QUERY);

    function update() {
      setReduced(
        mediaQuery.matches ||
          document.documentElement.dataset.motion === "reduced",
      );
    }

    update();

    mediaQuery.addEventListener("change", update);

    const observer = new MutationObserver(update);

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });

    return () => {
      mediaQuery.removeEventListener("change", update);

      observer.disconnect();
    };
  }, []);

  return reduced;
}
