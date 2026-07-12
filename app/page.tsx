"use client";

import { MissionShell } from "@/components/mission/MissionShell";
import { EventTimeline } from "@/components/mission/EventTimeline";
import { MissionPlanPanel } from "@/components/mission/MissionPlan";
import { AgentStatusList } from "@/components/mission/AgentStatusList";
import { SituationContext } from "@/components/mission/SituationContext";
import { useMissionContext } from "@/components/mission/MissionContext";

export default function OverviewPage() {
  return (
    <MissionShell
      title="Earthquake Response"
      nav={{ label: "GEO OPS", target: "/operations" }}
      left={
        <div className="w-[22%] min-w-[240px] shrink-0">
          <TimelineRegion />
        </div>
      }
      center={
        <div className="flex-1 min-w-0">
          <PlanRegion />
        </div>
      }
      right={
        <div className="w-[26%] min-w-[280px] shrink-0 bg-carbon border-l border-steel-line overflow-y-auto">
          <AgentsRegion />
          <ContextRegion />
        </div>
      }
    />
  );
}

function TimelineRegion() {
  const { state } = useMissionContext();
  const latest = state.events.length ? state.events[state.events.length - 1].timestamp : null;
  return <EventTimeline events={state.events} latestTimestamp={latest} />;
}

function PlanRegion() {
  const { state } = useMissionContext();
  const prev = state.planHistory[state.planHistory.length - 2] ?? null;
  return (
    <div className="flex flex-col h-full">
      <div className="bg-command-black border-b border-steel-line px-6 py-3 shrink-0">
        <h1 className="font-display text-2xl font-semibold text-bone tracking-tight">
          Mission Control
        </h1>
        <p className="font-sans text-[14px] text-ash">
          Live multi-agent earthquake response. Watch agents analyze, debate, and plan in real time.
        </p>
      </div>
      <div className="flex-1 min-h-0 border-t border-steel-line">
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
