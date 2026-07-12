"use client";

// Client-only mission socket + REST hydration hook. Normalizes everything
// through the mission reducer. Reconnects with bounded exponential backoff and
// rehydrates from GET /api/state after a (re)connection. Cleans up timers and
// listeners on unmount.

import { useCallback, useEffect, useReducer, useRef } from "react";
import { createInitialState, missionReducer } from "@/lib/mission-reducer";
import { fetchMissionState, parseServerMessage, requestRestart } from "@/lib/api";
import { RECONNECT_BACKOFF, WS_URL } from "@/lib/config";

export interface MissionController {
  state: ReturnType<typeof createInitialState>;
  restart: () => Promise<boolean>;
  isRestarting: boolean;
}

function backoffDelay(attempt: number): number {
  const { baseMs, maxMs, factor } = RECONNECT_BACKOFF;
  return Math.min(baseMs * factor ** attempt, maxMs);
}

export function useMissionState(): MissionController {
  const [state, dispatch] = useReducer(missionReducer, undefined, createInitialState);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempt = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closedByUnmount = useRef(false);
  const isRestarting = useRef(false);
  const [restarting, setRestarting] = useReducer((n: number) => n + 1, 0);

  // Stable ref to the open function so scheduleReconnect can call it without a
  // circular useCallback dependency.
  const openRef = useRef<() => void>(() => {});

  const hydrate = useCallback(async () => {
    const snapshot = await fetchMissionState();
    if (snapshot) dispatch({ type: "hydrate", snapshot });
  }, []);

  function scheduleReconnect() {
    if (closedByUnmount.current) return;
    if (reconnectTimer.current) return;
    const delay = backoffDelay(reconnectAttempt.current);
    reconnectAttempt.current += 1;
    dispatch({ type: "connection", status: "reconnecting" });
    reconnectTimer.current = setTimeout(() => {
      reconnectTimer.current = null;
      openRef.current();
    }, delay);
  }

  function openSocket() {
    if (typeof window === "undefined") return;
    if (closedByUnmount.current) return;

    dispatch({
      type: "connection",
      status: reconnectAttempt.current === 0 ? "connecting" : "reconnecting",
    });

    let ws: WebSocket;
    try {
      ws = new WebSocket(WS_URL);
    } catch {
      scheduleReconnect();
      return;
    }
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectAttempt.current = 0;
      dispatch({ type: "connection", status: "connected" });
      // Recover missed messages after (re)connect.
      void hydrate();
    };

    ws.onmessage = (event: MessageEvent) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(event.data as string);
      } catch {
        return;
      }
      // Validate at the network boundary: unknown types and malformed payloads
      // are dropped before they can reach the reducer.
      const message = parseServerMessage(parsed);
      if (!message) return;
      dispatch({ type: "message", message });
    };

    ws.onerror = () => {
      dispatch({ type: "connection", status: "error" });
    };

    ws.onclose = () => {
      if (closedByUnmount.current) return;
      dispatch({
        type: "disconnect",
        message: "Connection lost. Retaining last valid state.",
      });
      scheduleReconnect();
    };
  }

  useEffect(() => {
    closedByUnmount.current = false;
    openRef.current = openSocket;
    void hydrate();
    openSocket();
    return () => {
      closedByUnmount.current = true;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
      wsRef.current?.close();
      wsRef.current = null;
    };
    // openSocket is stable for the lifetime of the component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restart = useCallback(async (): Promise<boolean> => {
    if (isRestarting.current) return false;
    isRestarting.current = true;
    setRestarting();
    const ok = await requestRestart();
    if (ok) {
      dispatch({ type: "reset" });
    }
    isRestarting.current = false;
    setRestarting();
    return ok;
  }, []);

  return { state, restart, isRestarting: restarting % 2 === 1 };
}
