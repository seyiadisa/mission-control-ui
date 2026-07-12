"use client";

import { MissionShell } from "@/components/mission/MissionShell";
import { EventTimeline } from "@/components/mission/EventTimeline";
import { MissionPlanPanel } from "@/components/mission/MissionPlan";
import { AgentStatusList } from "@/components/mission/AgentStatusList";
import { SituationContext } from "@/components/mission/SituationContext";
import { OperationsMap } from "@/components/map/OperationsMap";
import { OperationsMobile } from "@/components/mobile/OperationsMobile";
import { useMissionContext } from "@/components/mission/MissionContext";

// Desktop: three-column workspace (timeline 22% / map+plan 52% / context 26%).
// Mobile (below lg): map hero + plan summary + tabbed detail (see OperationsMobile).
export default function OperationsPage() {
  return (
    <MissionShell
      title="Geospatial Operations"
      nav={{ label: "OVERVIEW", target: "/" }}
      left={
        <div className="hidden lg:block w-[22%] min-w-[240px] shrink-0">
          <TimelineRegion />
        </div>
      }
      center={
        <div className="hidden lg:flex w-[52%] min-w-0">
          <CenterRegion />
        </div>
      }
      right={
        <div className="hidden lg:block w-[26%] min-w-[280px] shrink-0 bg-carbon border-l border-steel-line overflow-y-auto">
          <AgentsRegion />
          <ContextRegion />
        </div>
      }
    >
      <div className="lg:hidden flex-1 min-h-0">
        <OperationsMobile />
      </div>
    </MissionShell>
  );
}

function TimelineRegion() {
  const { state } = useMissionContext();
  const latest = state.events.length ? state.events[state.events.length - 1].timestamp : null;
  return <EventTimeline events={state.events} latestTimestamp={latest} />;
}

function CenterRegion() {
  const { state } = useMissionContext();
  const prev = state.planHistory[state.planHistory.length - 2] ?? null;
  return (
    <div className="flex flex-col h-full min-h-0 w-full">
      <div className="flex-1 min-h-0 relative">
        <OperationsMap events={state.events} context={state.context} />
      </div>
      <div className="h-64 shrink-0">
        <MissionPlanPanel plan={state.currentPlan} prevPlan={prev} />
      </div>
    </div>
  );
}

function AgentsRegion() {
  const { state } = useMissionContext();
  return <AgentStatusList agents={Object.values(state.agents)} />;
}

function ContextRegion() {
  const { state } = useMissionContext();
  return <SituationContext context={state.context} />;
}
