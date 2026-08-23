"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useRouter } from "next/navigation";

import type { ApiErrorResponse, DevicesResponse } from "@/lib/traccar/types";

export const FLEET_POLL_INTERVAL_MS = 30_000;

export type FleetRefreshError = {
  message: string;
  retryable: boolean;
};

export type FleetDevicesState =
  | {
      status: "loading";
      data: null;
      isRefreshing: false;
      refreshError: null;
    }
  | {
      status: "success";
      data: DevicesResponse;
      isRefreshing: boolean;
      refreshError: FleetRefreshError | null;
    }
  | {
      status: "error";
      data: null;
      isRefreshing: false;
      refreshError: null;
      message: string;
      retryable: boolean;
    };

const INITIAL_STATE: FleetDevicesState = {
  status: "loading",
  data: null,
  isRefreshing: false,
  refreshError: null,
};

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }

  const errorValue = (value as Record<string, unknown>).error;

  return (
    typeof errorValue === "object" &&
    errorValue !== null &&
    "message" in errorValue
  );
}

function isDevicesResponse(value: unknown): value is DevicesResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    Array.isArray(record.devices) &&
    typeof record.meta === "object" &&
    record.meta !== null
  );
}

export function useFleetDevices() {
  const router = useRouter();

  const [state, setState] = useState<FleetDevicesState>(INITIAL_STATE);

  const manualRefreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    let disposed = false;

    let scheduledRequest: number | null = null;

    let activeController: AbortController | null = null;

    let requestSequence = 0;

    function clearScheduledRequest() {
      if (scheduledRequest !== null) {
        window.clearTimeout(scheduledRequest);

        scheduledRequest = null;
      }
    }

    function scheduleNextRequest() {
      clearScheduledRequest();

      if (disposed || document.visibilityState === "hidden") {
        return;
      }

      scheduledRequest = window.setTimeout(() => {
        void requestDevices(false);
      }, FLEET_POLL_INTERVAL_MS);
    }

    function applyRequestError(message: string, retryable: boolean) {
      setState((currentState) => {
        /*
         * Si ya teníamos una flota válida,
         * la conservamos y mostramos un único
         * aviso de actualización interrumpida.
         */
        if (currentState.status === "success") {
          return {
            ...currentState,
            isRefreshing: false,

            refreshError: {
              message,
              retryable,
            },
          };
        }

        return {
          status: "error",
          data: null,
          isRefreshing: false,
          refreshError: null,
          message,
          retryable,
        };
      });
    }

    async function requestDevices(isInitialRequest: boolean) {
      clearScheduledRequest();

      activeController?.abort();

      const controller = new AbortController();

      activeController = controller;

      const currentRequest = ++requestSequence;

      let shouldContinuePolling = true;

      if (isInitialRequest) {
        setState(INITIAL_STATE);
      } else {
        setState((currentState) => {
          if (currentState.status === "success") {
            /*
             * No eliminamos refreshError mientras
             * reintentamos. Así evitamos que el
             * aviso desaparezca y reaparezca en
             * cada fallo consecutivo.
             */
            return {
              ...currentState,
              isRefreshing: true,
            };
          }

          return INITIAL_STATE;
        });
      }

      try {
        const response = await fetch("/api/devices", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });

        const payload: unknown = await response.json().catch(() => null);

        if (disposed || currentRequest !== requestSequence) {
          return;
        }

        if (response.status === 401) {
          shouldContinuePolling = false;

          router.replace("/login?reason=session-expired");

          router.refresh();

          return;
        }

        if (!response.ok) {
          const apiError = isApiErrorResponse(payload) ? payload.error : null;

          applyRequestError(
            apiError?.message ?? "No fue posible actualizar la flota.",

            apiError?.retryable ?? true,
          );

          return;
        }

        if (!isDevicesResponse(payload)) {
          applyRequestError(
            "La aplicación recibió una respuesta inesperada al actualizar la flota.",
            true,
          );

          return;
        }

        setState({
          status: "success",
          data: payload,
          isRefreshing: false,
          refreshError: null,
        });
      } catch (error) {
        const wasAborted =
          error instanceof Error && error.name === "AbortError";

        if (wasAborted) {
          return;
        }

        if (disposed || currentRequest !== requestSequence) {
          return;
        }

        applyRequestError(
          "No pudimos actualizar la flota. Se conservan los últimos datos disponibles.",
          true,
        );
      } finally {
        if (disposed || currentRequest !== requestSequence) {
          return;
        }

        if (activeController === controller) {
          activeController = null;
        }

        if (shouldContinuePolling) {
          scheduleNextRequest();
        }
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        clearScheduledRequest();
        activeController?.abort();

        setState((currentState) =>
          currentState.status === "success"
            ? {
                ...currentState,
                isRefreshing: false,
              }
            : currentState,
        );

        return;
      }

      void requestDevices(false);
    }

    manualRefreshRef.current = () => {
      void requestDevices(false);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    void requestDevices(true);

    return () => {
      disposed = true;

      clearScheduledRequest();
      activeController?.abort();

      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [router]);

  const refresh = useCallback(() => {
    manualRefreshRef.current();
  }, []);

  return {
    state,
    refresh,
    pollIntervalMs: FLEET_POLL_INTERVAL_MS,
  };
}
