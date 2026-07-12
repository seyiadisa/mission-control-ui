"use client";

// Shared mission shell: provides the live mission state once, renders the
// persistent chrome (header, connection banner, live ticker), and lays out
// route-specific left/center/right regions. Used by both / and /operations.

import { MissionProvider, useMissionContext } from "@/components/mission/MissionContext";
import { useRouter } from "next/navigation";
import { useClock } from "@/hooks/useClock";
import { MissionHeader } from "@/components/mission/MissionHeader";
import { ConnectionBanner } from "@/components/mission/ConnectionBanner";
import { LiveEventTicker } from "@/components/mission/LiveEventTicker";
import type { ReactNode } from "react";

interface MissionShellProps {
  left: ReactNode;
  center: ReactNode;
  right: ReactNode;
  centerClassName?: string;
}

function ShellInner({ left, center, right, centerClassName }: MissionShellProps) {
  const router = useRouter();
  const { state, restart, isRestarting } = useMissionContext();
  const clock = useClock();

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <MissionHeader
        scenarioName={state.scenario?.name ?? "CARACAS + LA GUAIRA"}
        connection={state.connection}
        runtime={state.runtime}
        risk={state.currentPlan?.overall_risk ?? null}
        planVersion={state.currentPlan?.version ?? null}
        eventCount={state.events.length}
        clock={clock}
        onOverview={() => router.push("/")}
        onRestart={() => void restart()}
        restarting={isRestarting}
      />
      <ConnectionBanner connection={state.connection} message={state.errorMessage} />

      <main className="flex-1 flex overflow-hidden min-h-0">
        {left}
        <div className={`flex flex-col min-w-0 min-h-0 ${centerClassName ?? ""}`}>{center}</div>
        {right}
      </main>

      <LiveEventTicker latest={state.latestFeedItem} connection={state.connection} />
    </div>
  );
}

export function MissionShell(props: MissionShellProps) {
  return (
    <MissionProvider>
      <ShellInner {...props} />
    </MissionProvider>
  );
}
