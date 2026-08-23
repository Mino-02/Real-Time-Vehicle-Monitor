"use client";

import {
  Ban,
  CircleHelp,
  LoaderCircle,
  Radio,
  RotateCw,
  ServerOff,
  Truck,
  WifiOff,
  type LucideIcon,
} from "lucide-react";

import { useRouter } from "next/navigation";

import { useCallback, useEffect, useRef, useState } from "react";

import { LogoutButton } from "@/components/auth/logout-button";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";

import type {
  ApiErrorResponse,
  DevicesResponse,
  FleetMeta,
  SessionUser,
} from "@/lib/traccar/types";

type DevicesLoadState =
  | {
      status: "loading";
    }
  | {
      status: "success";
      data: DevicesResponse;
    }
  | {
      status: "error";
      message: string;
      retryable: boolean;
    };

type MonitorWorkspaceProps = {
  user: SessionUser;
};

type FleetMetric = {
  label: string;
  value: number;
  icon: LucideIcon;
  iconClassName: string;
};

function formatUpdateTime(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "Actualización reciente";
  }

  return new Intl.DateTimeFormat("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function isErrorPayload(value: unknown): value is ApiErrorResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return "error" in value;
}

function FleetConnectionStatus({ state }: { state: DevicesLoadState }) {
  if (state.status === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-w-40 items-center gap-2 text-xs font-medium text-secondary"
      >
        <LoaderCircle
          aria-hidden="true"
          size={15}
          strokeWidth={1.8}
          className="animate-spin motion-reduce:animate-none"
        />

        <span>Sincronizando flota</span>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-w-40 items-center gap-2 text-xs font-medium text-warning"
      >
        <ServerOff aria-hidden="true" size={15} strokeWidth={1.8} />

        <span>Datos no disponibles</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-w-40 items-center gap-2 text-xs font-medium text-secondary"
    >
      <Truck aria-hidden="true" size={15} strokeWidth={1.8} />

      <span className="data-numeric">{state.data.meta.total} vehículos</span>
    </div>
  );
}

function FleetLoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="min-h-64 p-4"
    >
      <span className="sr-only">Cargando vehículos</span>

      <div
        aria-hidden="true"
        className="animate-pulse space-y-4 motion-reduce:animate-none"
      >
        <div className="h-4 w-44 rounded-control bg-surface-strong" />

        <div className="grid grid-cols-2 gap-px overflow-hidden border border-divider bg-divider md:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-24 bg-surface p-4">
              <div className="h-3 w-20 rounded-control bg-surface-strong" />
              <div className="mt-3 h-6 w-12 rounded-control bg-surface-strong" />
            </div>
          ))}
        </div>

        <div className="h-4 w-72 rounded-control bg-surface-strong" />
      </div>
    </div>
  );
}

function FleetSummary({ meta }: { meta: FleetMeta }) {
  const metrics: FleetMetric[] = [
    {
      label: "Vehículos",
      value: meta.total,
      icon: Truck,
      iconClassName: "text-secondary",
    },
    {
      label: "En línea",
      value: meta.online,
      icon: Radio,
      iconClassName: "text-secondary",
    },
    {
      label: "Sin conexión",
      value: meta.offline,
      icon: WifiOff,
      iconClassName: "text-offline",
    },
    {
      label: "Desconocido",
      value: meta.unknown,
      icon: CircleHelp,
      iconClassName: "text-info",
    },
    {
      label: "Deshabilitados",
      value: meta.disabled,
      icon: Ban,
      iconClassName: "text-muted",
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-px bg-divider md:grid-cols-5">
      {metrics.map(({ label, value, icon: Icon, iconClassName }) => (
        <div key={label} className="min-h-24 bg-surface p-4">
          <dt className="flex items-center gap-2 text-xs font-medium text-muted">
            <Icon
              aria-hidden="true"
              size={16}
              strokeWidth={1.8}
              className={iconClassName}
            />

            <span>{label}</span>
          </dt>

          <dd className="data-numeric mt-2 text-2xl font-semibold tracking-tight text-foreground">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function MonitorWorkspace({ user }: MonitorWorkspaceProps) {
  const router = useRouter();

  const requestControllerRef = useRef<AbortController | null>(null);

  const [devicesState, setDevicesState] = useState<DevicesLoadState>({
    status: "loading",
  });

  const loadDevices = useCallback(async () => {
    requestControllerRef.current?.abort();

    const abortController = new AbortController();

    requestControllerRef.current = abortController;

    setDevicesState({
      status: "loading",
    });

    try {
      const response = await fetch("/api/devices", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal: abortController.signal,
      });

      const payload: unknown = await response.json().catch(() => null);

      if (response.status === 401) {
        router.replace("/login?reason=session-expired");

        router.refresh();

        return;
      }

      if (!response.ok) {
        const errorPayload = isErrorPayload(payload) ? payload : null;

        setDevicesState({
          status: "error",
          message:
            errorPayload?.error.message ??
            "No fue posible cargar los vehículos.",
          retryable: errorPayload?.error.retryable ?? true,
        });

        return;
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        !("devices" in payload) ||
        !("meta" in payload)
      ) {
        setDevicesState({
          status: "error",
          message: "El servidor devolvió una respuesta inesperada.",
          retryable: true,
        });

        return;
      }

      setDevicesState({
        status: "success",
        data: payload as DevicesResponse,
      });
    } catch (error) {
      const wasAborted = error instanceof Error && error.name === "AbortError";

      if (wasAborted) {
        return;
      }

      setDevicesState({
        status: "error",
        message:
          "No pudimos comunicarnos con la aplicación. Revisa tu conexión y vuelve a intentarlo.",
        retryable: true,
      });
    }
  }, [router]);

  useEffect(() => {
    void loadDevices();

    return () => {
      requestControllerRef.current?.abort();
    };
  }, [loadDevices]);

  return (
    <div className="min-h-dvh bg-app text-foreground">
      <header className="border-b border-divider bg-surface">
        <div className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2 sm:px-6">
          <BrandLockup />

          <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
            <FleetConnectionStatus state={devicesState} />

            <div
              aria-hidden="true"
              className="hidden h-6 w-px bg-divider lg:block"
            />

            <div className="hidden max-w-48 lg:block">
              <p className="truncate text-xs font-semibold text-foreground">
                {user.name}
              </p>

              {user.email && (
                <p className="truncate text-xs text-muted">{user.email}</p>
              )}
            </div>

            <ThemeSwitcher />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="p-4 sm:p-6">
        <section
          aria-labelledby="fleet-data-heading"
          className="mx-auto max-w-6xl overflow-hidden rounded-panel border border-divider bg-surface"
        >
          <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-divider px-4 py-3">
            <div>
              <h1
                id="fleet-data-heading"
                className="text-base font-semibold text-foreground"
              >
                Estado de la flota
              </h1>

              <p className="mt-0.5 text-xs text-muted">
                Información disponible para el monitor operacional.
              </p>
            </div>

            {devicesState.status === "success" && (
              <p className="data-numeric text-xs text-muted">
                Actualizado a las{" "}
                {formatUpdateTime(devicesState.data.meta.fetchedAt)}
              </p>
            )}
          </header>

          {devicesState.status === "loading" && <FleetLoadingState />}

          {devicesState.status === "error" && (
            <div
              role="alert"
              className="flex min-h-64 items-center justify-center p-6"
            >
              <div className="max-w-md text-center">
                <ServerOff
                  aria-hidden="true"
                  size={28}
                  strokeWidth={1.6}
                  className="mx-auto text-warning"
                />

                <h2 className="mt-3 text-base font-semibold text-foreground">
                  No pudimos cargar la flota
                </h2>

                <p className="mt-2 text-sm leading-6 text-secondary">
                  {devicesState.message}
                </p>

                {devicesState.retryable && (
                  <button
                    type="button"
                    onClick={() => void loadDevices()}
                    className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-control border border-control bg-surface px-3 text-sm font-medium text-foreground transition-colors duration-150 ease-out hover:border-control-hover hover:bg-surface-subtle"
                  >
                    <RotateCw aria-hidden="true" size={16} strokeWidth={1.8} />
                    Reintentar
                  </button>
                )}
              </div>
            </div>
          )}

          {devicesState.status === "success" && (
            <>
              <FleetSummary meta={devicesState.data.meta} />

              {devicesState.data.meta.total === 0 ? (
                <div className="flex min-h-40 items-center justify-center border-t border-divider p-6">
                  <div className="max-w-md text-center">
                    <Truck
                      aria-hidden="true"
                      size={26}
                      strokeWidth={1.6}
                      className="mx-auto text-muted"
                    />

                    <h2 className="mt-3 text-sm font-semibold text-foreground">
                      No hay vehículos asignados
                    </h2>

                    <p className="mt-1 text-sm leading-6 text-secondary">
                      La cuenta inició sesión correctamente, pero no tiene
                      vehículos disponibles.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border-t border-divider px-4 py-3">
                  <p className="text-sm leading-6 text-secondary">
                    La información de los vehículos está disponible y lista para
                    la selección operacional.
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
