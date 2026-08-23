"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useRouter } from "next/navigation";

import type {
  ApiErrorResponse,
  PositionResponse,
  VehiclePosition,
} from "@/lib/traccar/types";

export const POSITION_POLL_INTERVAL_MS = 8_000;

export type PositionClientError = {
  message: string;
  retryable: boolean;
};

export type VehiclePositionState = {
  status: "idle" | "loading" | "ready" | "empty" | "error";

  position: VehiclePosition | null;

  fetchedAt: string | null;

  isRefreshing: boolean;

  error: PositionClientError | null;
};

const INITIAL_STATE: VehiclePositionState = {
  status: "idle",
  position: null,
  fetchedAt: null,
  isRefreshing: false,
  error: null,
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

function isPositionResponse(value: unknown): value is PositionResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return "position" in record && typeof record.fetchedAt === "string";
}

export function useVehiclePosition(deviceId: number | null) {
  const router = useRouter();

  const [state, setState] = useState<VehiclePositionState>(INITIAL_STATE);

  const manualRefreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (deviceId === null) {
      setState(INITIAL_STATE);

      manualRefreshRef.current = () => {};

      return;
    }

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
        void requestPosition(false, false);
      }, POSITION_POLL_INTERVAL_MS);
    }

    async function requestPosition(
      isInitialRequest: boolean,
      showRefreshIndicator: boolean,
    ) {
      clearScheduledRequest();

      activeController?.abort();

      const controller = new AbortController();

      activeController = controller;

      const currentRequest = ++requestSequence;

      let shouldContinuePolling = true;

      if (isInitialRequest) {
        setState({
          status: "loading",
          position: null,
          fetchedAt: null,
          isRefreshing: false,
          error: null,
        });
      } else if (showRefreshIndicator) {
        setState((currentState) => ({
          ...currentState,
          isRefreshing: true,
        }));
      }

      try {
        const response = await fetch(`/api/positions?deviceId=${deviceId}`, {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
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

          setState((currentState) => ({
            status: currentState.position ? "ready" : "error",

            position: currentState.position,

            fetchedAt: currentState.fetchedAt,

            isRefreshing: false,

            error: {
              message:
                apiError?.message ?? "No se pudo actualizar la ubicación.",

              retryable: apiError?.retryable ?? true,
            },
          }));

          return;
        }

        if (!isPositionResponse(payload)) {
          setState((currentState) => ({
            status: currentState.position ? "ready" : "error",

            position: currentState.position,

            fetchedAt: currentState.fetchedAt,

            isRefreshing: false,

            error: {
              message: "No se pudieron procesar los datos de ubicación.",

              retryable: true,
            },
          }));

          return;
        }

        if (payload.position) {
          setState({
            status: "ready",
            position: payload.position,
            fetchedAt: payload.fetchedAt,
            isRefreshing: false,
            error: null,
          });
        } else {
          setState({
            status: "empty",
            position: null,
            fetchedAt: payload.fetchedAt,
            isRefreshing: false,
            error: null,
          });
        }
      } catch (error) {
        const wasAborted =
          error instanceof Error && error.name === "AbortError";

        if (wasAborted) {
          return;
        }

        if (disposed || currentRequest !== requestSequence) {
          return;
        }

        setState((currentState) => ({
          status: currentState.position ? "ready" : "error",

          position: currentState.position,

          fetchedAt: currentState.fetchedAt,

          isRefreshing: false,

          error: {
            message: "Revisa la conexión y reintenta.",

            retryable: true,
          },
        }));
      } finally {
        if (disposed || currentRequest !== requestSequence) {
          return;
        }

        setState((currentState) => ({
          ...currentState,
          isRefreshing: false,
        }));

        if (shouldContinuePolling) {
          scheduleNextRequest();
        }
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        clearScheduledRequest();
        activeController?.abort();

        return;
      }

      void requestPosition(false, false);
    }

    manualRefreshRef.current = () => {
      void requestPosition(false, true);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    void requestPosition(true, false);

    return () => {
      disposed = true;

      clearScheduledRequest();
      activeController?.abort();

      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [deviceId, router]);

  const refresh = useCallback(() => {
    manualRefreshRef.current();
  }, []);

  return {
    state,
    refresh,
    pollIntervalMs: POSITION_POLL_INTERVAL_MS,
  };
}
