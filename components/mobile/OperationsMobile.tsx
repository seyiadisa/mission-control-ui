"use client";

// Mobile operations view: map hero (~44%), plan summary, then ARIA tabbed
// Events/Context/Agents, with full plan / layers / restart in bottom sheets.
// Progressive disclosure instead of compressing desktop rails.

import { useState } from "react";
import { useMissionContext } from "@/components/mission/MissionContext";
import { EventTimeline } from "@/components/mission/EventTimeline";
import { SituationContext } from "@/components/mission/SituationContext";
import { AgentStatusList } from "@/components/mission/AgentStatusList";
import { MissionPlanPanel } from "@/components/mission/MissionPlan";
import { OperationsMap } from "@/components/map/OperationsMap";
import { BottomSheet } from "./BottomSheet";
import { DEFAULT_LAYERS, nextTabIndex, toggleLayer } from "@/lib/ui-helpers";
import type { LayerVisibility } from "@/lib/types";
import type { KeyboardEvent, ReactNode } from "react";

type TabId = "events" | "context" | "agents";

const TABS: { id: TabId; label: string }[] = [
  { id: "events", label: "EVENTS" },
  { id: "context", label: "CONTEXT" },
  { id: "agents", label: "AGENTS" },
];

export function OperationsMobile() {
  const { state, restart, isRestarting } = useMissionContext();
  const [tab, setTab] = useState<TabId>("events");
  const [sheet, setSheet] = useState<null | "plan" | "layers" | "restart">(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [layers, setLayers] = useState<LayerVisibility>(DEFAULT_LAYERS);
  const [restartFeedback, setRestartFeedback] = useState<"pending" | "ok" | "fail" | null>(null);

  const prevPlan = state.planHistory[state.planHistory.length - 2] ?? null;
  const latestTs = state.events.length ? state.events[state.events.length - 1].timestamp : null;

  const commitRestart = async () => {
    if (isRestarting) return;
    setSheet(null);
    setRestartFeedback("pending");
    const ok = await restart();
    setRestartFeedback(ok ? "ok" : "fail");
    if (ok) setTimeout(() => setRestartFeedback(null), 4000);
    else setTimeout(() => setRestartFeedback(null), 6000);
  };

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const idx = TABS.findIndex((t) => t.id === tab);
    const next = nextTabIndex(e.key, idx, TABS.length);
    if (next === idx) return;
    e.preventDefault();
    const id = TABS[next].id;
    setTab(id);
    // Move focus to the newly selected tab (automatic activation).
    requestAnimationFrame(() => {
      document.getElementById(`tab-${id}`)?.focus();
    });
  };

  const toggleLayerKey = (key: keyof LayerVisibility) =>
    setLayers((prev) => toggleLayer(prev, key));

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Map hero */}
      <div className="relative h-[44%] min-h-[220px] w-full bg-carbon border-b border-steel-line overflow-hidden shrink-0">
        <OperationsMap events={state.events} context={state.context} layers={layers} />
      </div>

      {/* Plan summary */}
      <div className="bg-carbon border-b border-steel-line p-3 shrink-0">
        <div className="flex justify-between items-start mb-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-bone tracking-wide uppercase">
              OVERWATCH / PLAN v{state.currentPlan?.version ?? "—"}
            </h2>
            <div className="flex items-center gap-3 mt-1 font-mono text-[11px]">
              <span className="text-signal-cyan">
                CONF: {state.currentPlan ? `${Math.round(state.currentPlan.confidence * 100)}%` : "—"}
              </span>
              <span className="w-1 h-1 rounded-full bg-steel-line" aria-hidden />
              <span className="text-attention-amber">RISK: {state.currentPlan?.overall_risk ?? "—"}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSheet("plan")}
              className="bg-surface-high border border-steel-line px-3 py-1.5 text-bone font-display text-[12px] hover:bg-surface-low transition-colors rounded-sm flex items-center gap-1"
            >
              VIEW PLAN
            </button>
            {/* Compact overflow control for mobile-only actions (layers, restart). */}
            <div className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="More actions"
                onClick={() => setMenuOpen((o) => !o)}
                className="w-9 h-9 flex items-center justify-center bg-surface-high border border-steel-line rounded-sm text-bone hover:bg-surface-low transition-colors"
              >
                ⋮
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  aria-label="More actions"
                  className="absolute right-0 mt-1 z-30 min-w-[10rem] bg-carbon border border-steel-line rounded-sm shadow-lg py-1"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setSheet("layers");
                    }}
                    className="w-full text-left px-3 py-2 font-display text-[13px] text-bone hover:bg-surface-low"
                  >
                    Map layers
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setSheet("restart");
                    }}
                    className="w-full text-left px-3 py-2 font-display text-[13px] text-critical-vermilion hover:bg-surface-low"
                  >
                    Restart Mission
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {state.currentPlan?.actions[0] && (
          <div className="bg-surface-low border border-steel-line p-2 rounded-sm">
            <span className="font-mono text-[10px] text-ash block mb-0.5 uppercase">Primary directive</span>
            <p className="font-sans text-[14px] text-bone">{state.currentPlan.actions[0]}</p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-steel-line bg-command-black shrink-0" role="tablist" aria-label="Mission detail">
        {TABS.map((t) => {
          const selected = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={onTabKeyDown}
              className={`flex-1 py-3 font-display text-sm tracking-wide text-center transition-colors ${
                selected
                  ? "text-signal-cyan border-b-2 border-signal-cyan bg-graphite/50"
                  : "text-ash hover:text-bone border-b-2 border-transparent"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab panels */}
      <div className="flex-1 overflow-y-auto bg-command-black min-h-0">
        <TabPanel id="events" active={tab === "events"}>
          <EventTimeline events={state.events} latestTimestamp={latestTs} />
        </TabPanel>
        <TabPanel id="context" active={tab === "context"}>
          <SituationContext context={state.context} />
        </TabPanel>
        <TabPanel id="agents" active={tab === "agents"}>
          <AgentStatusList agents={Object.values(state.agents)} />
        </TabPanel>
      </div>

      {/* Bottom sheets */}
      <BottomSheet open={sheet === "plan"} title="Commander Plan" onClose={() => setSheet(null)}>
        <MissionPlanPanel plan={state.currentPlan} prevPlan={prevPlan} />
      </BottomSheet>

      <BottomSheet
        open={sheet === "layers"}
        title="Map Layers"
        description="Toggle which supported map layers are shown. Hospitals and roads appear in the context list when coordinates are available."
        onClose={() => setSheet(null)}
      >
        <ul className="space-y-2">
          <LayerToggle label="Epicenter" checked={layers.epicenter} onChange={() => toggleLayerKey("epicenter")} />
          <LayerToggle label="Affected radius (~100 km)" checked={layers.radius} onChange={() => toggleLayerKey("radius")} />
          <LayerToggle label="Event markers" checked={layers.events} onChange={() => toggleLayerKey("events")} />
        </ul>
      </BottomSheet>

      <BottomSheet
        open={sheet === "restart"}
        title="Restart Mission"
        description="Restarting discards the current simulation state and begins a fresh demo. This cannot be undone."
        onClose={() => setSheet(null)}
      >
        {restartFeedback === "pending" && (
          <p className="font-mono text-[12px] text-attention-amber mb-3" role="status" aria-live="polite">
            RESTARTING…
          </p>
        )}
        {restartFeedback === "ok" && (
          <p className="font-mono text-[12px] text-stable-green mb-3" role="status" aria-live="polite">
            RESTARTED
          </p>
        )}
        {restartFeedback === "fail" && (
          <p className="font-mono text-[12px] text-critical-vermilion mb-3" role="status" aria-live="polite">
            RESTART FAILED
          </p>
        )}
        <button
          type="button"
          onClick={commitRestart}
          disabled={isRestarting}
          className="w-full py-2 bg-critical-vermilion text-command-black font-display text-sm rounded-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isRestarting ? "RESTARTING…" : "CONFIRM RESTART"}
        </button>
      </BottomSheet>
    </div>
  );
}

function TabPanel({ id, active, children }: { id: TabId; active: boolean; children: ReactNode }) {
  return (
    <div
      role="tabpanel"
      id={`panel-${id}`}
      aria-labelledby={`tab-${id}`}
      hidden={!active}
      className="min-h-0"
    >
      {active && children}
    </div>
  );
}

function LayerToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3">
      <label htmlFor={`layer-${label}`} className="font-sans text-[14px] text-bone">
        {label}
      </label>
      <input
        id={`layer-${label}`}
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={onChange}
        className="h-5 w-5 accent-signal-cyan"
      />
    </li>
  );
}
