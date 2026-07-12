"use client";

// Shared mission context. The live socket + REST hydration run exactly once in
// MissionProvider; every panel reads the same state via useMissionContext so we
// never open duplicate WebSockets.

import { createContext, useContext } from "react";
import { useMissionState } from "@/hooks/useMissionState";

const MissionContext = createContext<ReturnType<typeof useMissionState> | null>(null);

export function MissionProvider({ children }: { children: React.ReactNode }) {
  const controller = useMissionState();
  return <MissionContext.Provider value={controller}>{children}</MissionContext.Provider>;
}

export function useMissionContext(): ReturnType<typeof useMissionState> {
  const ctx = useContext(MissionContext);
  if (!ctx) {
    throw new Error("useMissionContext must be used within a MissionProvider");
  }
  return ctx;
}
