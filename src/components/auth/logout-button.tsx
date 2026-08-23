"use client";

import { LoaderCircle, LogOut, CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error("Logout request failed");
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setErrorMessage("No fue posible cerrar la sesión. Vuelve a intentarlo.");

      setIsLoggingOut(false);
    }
  }

  return (
    <div className="relative flex shrink-0 items-center">
      {errorMessage && (
        <div
          role="alert"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-1200 flex w-[min(18rem,calc(100vw-1.5rem))] items-start gap-2 rounded-panel border border-critical-border bg-critical-surface p-3 text-critical shadow-overlay"
        >
          <CircleAlert
            aria-hidden="true"
            size={16}
            strokeWidth={1.8}
            className="mt-0.5 shrink-0"
          />

          <p className="text-xs leading-5">{errorMessage}</p>
        </div>
      )}

      <button
        type="button"
        aria-busy={isLoggingOut}
        disabled={isLoggingOut}
        onClick={handleLogout}
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-control border border-control bg-surface px-3 text-sm font-medium text-secondary transition-colors duration-150 ease-out hover:border-control-hover hover:bg-surface-subtle hover:text-foreground disabled:cursor-wait disabled:text-disabled"
      >
        {isLoggingOut ? (
          <LoaderCircle
            aria-hidden="true"
            size={17}
            strokeWidth={1.8}
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <LogOut aria-hidden="true" size={17} strokeWidth={1.8} />
        )}

        <span className="hidden sm:inline">
          {isLoggingOut ? "Cerrando…" : "Cerrar sesión"}
        </span>

        <span className="sr-only sm:hidden">
          {isLoggingOut ? "Cerrando sesión" : "Cerrar sesión"}
        </span>
      </button>
    </div>
  );
}
