// Coverage for the operations-review fixes (Fix 1-5, 9) and snapshot alias
// compatibility (T2-101). Pure-function + reducer + parser assertions. No DOM.
// Run with `bun test tests/fixes-coverage.test.ts`.

import { describe, expect, it } from "bun:test";
import {
  createInitialState,
  missionReducer,
} from "@/lib/mission-reducer";
import type {
  AgentResponse,
  MissionEvent,
  MissionPlan,
  MissionStateSnapshot,
  ServerMessage,
} from "@/lib/types";
import {
  parseServerMessage,
  parseStateSnapshot,
  parseEvent,
  parseAgentResponse,
  parsePlan,
} from "@/lib/api";
import {
  formatEventProgress,
  nextTabIndex,
  toggleLayer,
  DEFAULT_LAYERS,
} from "@/lib/ui-helpers";

// ---- helpers ----
function baseEvent(overrides: Partial<MissionEvent> = {}): MissionEvent {
  return {
    timestamp: "06:32",
    event_type: "earthquake_detected",
    severity: "critical",
    title: "Twin Earthquakes Detected",
    description: "7.2 and 7.5",
    affected_agents: ["Overwatch", "Sentinel"],
    ...overrides,
  };
}
function baseResponse(overrides: Partial<AgentResponse> = {}): AgentResponse {
  return {
    agent_name: "Intelligence",
    callsign: "Sentinel",
    timestamp: "06:32",
    analysis: "Widespread damage.",
    recommendation: "Deploy SAR.",
    confidence: 0.85,
    ...overrides,
  };
}
function basePlan(overrides: Partial<MissionPlan> = {}): MissionPlan {
  return {
    version: 1,
    timestamp: "06:32",
    overall_risk: "CRITICAL",
    actions: ["Deploy SAR", "Stage triage"],
    reasoning: "Immediate response required.",
    confidence: 0.8,
    ...overrides,
  };
}
function startedWith(agents: string[] = ["Overwatch", "Sentinel", "Atlas", "Pulse", "Aegis"]) {
  const message: ServerMessage = {
    type: "mission_started",
    data: {
      scenario: { name: "Test", description: "d", agents, event_count: 10, events: [], context: {} },
      event_count: 10,
    },
  };
  return missionReducer(createInitialState(), { type: "message", message });
}

// =====================================================================
// Fix 2 — parseServerMessage validation
// =====================================================================
describe("parseServerMessage", () => {
  it("accepts every valid message type", () => {
    const cases: ServerMessage[] = [
      { type: "mission_started", data: { scenario: { name: "S", description: "d", agents: ["A"], event_count: 1, events: [] }, event_count: 1 } },
      { type: "event", data: baseEvent() },
      { type: "agent_response", data: baseResponse() },
      { type: "mission_plan", data: basePlan() },
      { type: "mission_complete", data: { status: "completed", plan_version: 3 } },
      { type: "error", data: { message: "boom" } },
    ];
    for (const m of cases) {
      const parsed = parseServerMessage(m);
      expect(parsed).not.toBeNull();
      expect(parsed?.type).toBe(m.type);
    }
  });

  it("rejects invalid JSON structures and unknown types", () => {
    expect(parseServerMessage(null)).toBeNull();
    expect(parseServerMessage(42)).toBeNull();
    expect(parseServerMessage("string")).toBeNull();
    expect(parseServerMessage({ type: "nope" })).toBeNull();
    expect(parseServerMessage({ type: "event" })).toBeNull(); // missing data
    expect(parseServerMessage({ type: "event", data: "x" })).toBeNull();
  });

  it("rejects malformed payloads that cannot be normalized safely", () => {
    // agent_response requires a callsign; without one it is dropped.
    expect(parseServerMessage({ type: "agent_response", data: { analysis: "x" } })).toBeNull();
    // mission_started requires a valid scenario.
    expect(parseServerMessage({ type: "mission_started", data: { event_count: 1 } })).toBeNull();
    // error requires a non-empty string message.
    expect(parseServerMessage({ type: "error", data: { message: "" } })).toBeNull();
  });

  it("normalizes oddly-shaped event/plan payloads instead of crashing", () => {
    // The parsers are intentionally lenient: they fill defaults rather than
    // dropping, so a malformed-but-object payload cannot corrupt state.
    const ev = parseServerMessage({ type: "event", data: { foo: 1 } });
    expect(ev).not.toBeNull();
    expect(ev?.type).toBe("event");
    const plan = parseServerMessage({ type: "mission_plan", data: { foo: 1 } });
    expect(plan).not.toBeNull();
    expect(plan?.type).toBe("mission_plan");
  });
});

// =====================================================================
// Fix 1 — deterministic snapshot/live merge
// =====================================================================
describe("applySnapshot merge", () => {
  it("a late snapshot with fewer events does not remove newer live events", () => {
    let state = startedWith();
    const live = baseEvent({ title: "Live event", timestamp: "06:32:01" });
    state = missionReducer(state, { type: "message", message: { type: "event", data: live } });
    const snap: MissionStateSnapshot = {
      status: "running",
      scenario: { name: "Snap", description: "d", agents: ["Overwatch"], event_count: 2, events: [], context: {} },
      memory: { events: [baseEvent({ title: "Snap event", timestamp: "06:32:02" })] },
    };
    state = missionReducer(state, { type: "hydrate", snapshot: snap });
    expect(state.events).toHaveLength(2);
    expect(state.events.some((e) => e.title === "Live event")).toBe(true);
    expect(state.events.some((e) => e.title === "Snap event")).toBe(true);
  });

  it("an older snapshot plan does not replace a newer live plan", () => {
    let state = startedWith();
    const livePlan = basePlan({ version: 5, overall_risk: "HIGH" });
    state = missionReducer(state, { type: "message", message: { type: "mission_plan", data: livePlan } });
    const snap: MissionStateSnapshot = {
      status: "running",
      scenario: { name: "S", description: "d", agents: ["Overwatch"], event_count: 1, events: [], context: {} },
      memory: { plan_history: [basePlan({ version: 2, overall_risk: "LOW" })] },
    };
    state = missionReducer(state, { type: "hydrate", snapshot: snap });
    expect(state.currentPlan?.version).toBe(5);
    expect(state.planHistory).toHaveLength(2);
  });

  it("snapshot-only history merges without duplication", () => {
    let state = startedWith();
    const snap: MissionStateSnapshot = {
      status: "running",
      scenario: { name: "S", description: "d", agents: ["Overwatch"], event_count: 2, events: [baseEvent({ title: "A" }), baseEvent({ title: "B" })], context: {} },
      memory: { events: [baseEvent({ title: "A" }), baseEvent({ title: "B" })], plan_history: [basePlan({ version: 1 })] },
    };
    state = missionReducer(state, { type: "hydrate", snapshot: snap });
    // A,B come from scenario.events AND memory.events — must dedupe to 2.
    expect(state.events).toHaveLength(2);
    expect(state.planHistory).toHaveLength(1);
  });

  it("snapshot responses cannot regress a newer agent state", () => {
    let state = startedWith();
    state = missionReducer(state, { type: "message", message: { type: "agent_response", data: baseResponse() } });
    const snap: MissionStateSnapshot = {
      status: "running",
      scenario: { name: "S", description: "d", agents: ["Sentinel"], event_count: 1, events: [], context: {} },
      memory: { responses: [baseResponse({ analysis: "old" })] },
    };
    state = missionReducer(state, { type: "hydrate", snapshot: snap });
    expect(state.agents["Sentinel"].lifecycle).toBe("ready");
    expect(state.agents["Sentinel"].has_responded).toBe(true);
    expect(state.agents["Sentinel"].last_analysis).toBe("Widespread damage.");
  });

  it("replaying the same WebSocket messages after hydration remains deduplicated", () => {
    let state = startedWith();
    const snap: MissionStateSnapshot = {
      status: "running",
      scenario: { name: "S", description: "d", agents: ["Overwatch"], event_count: 1, events: [baseEvent({ title: "A" })], context: {} },
    };
    state = missionReducer(state, { type: "hydrate", snapshot: snap });
    state = missionReducer(state, { type: "message", message: { type: "event", data: baseEvent({ title: "A" }) } });
    expect(state.events).toHaveLength(1);
  });
});

// =====================================================================
// Fix 5 — event progress numerator/denominator independence
// =====================================================================
describe("formatEventProgress", () => {
  it("renders received over total independently", () => {
    expect(formatEventProgress(4, 26)).toBe("EVENT 4/26");
  });
  it("uses em dash when total unknown", () => {
    expect(formatEventProgress(4, null)).toBe("EVENT 4/—");
    expect(formatEventProgress(4, undefined)).toBe("EVENT 4/—");
  });
  it("zero received with known total", () => {
    expect(formatEventProgress(0, 26)).toBe("EVENT 0/26");
  });
  it("does not clamp to 99 for real counts (only render cap at 999)", () => {
    expect(formatEventProgress(100, 150)).toBe("EVENT 100/150");
  });
});

// =====================================================================
// Fix 7 — tab keyboard navigation
// =====================================================================
describe("nextTabIndex", () => {
  it("Arrow Right wraps", () => {
    expect(nextTabIndex("ArrowRight", 0, 3)).toBe(1);
    expect(nextTabIndex("ArrowRight", 2, 3)).toBe(0);
  });
  it("Arrow Left wraps", () => {
    expect(nextTabIndex("ArrowLeft", 0, 3)).toBe(2);
    expect(nextTabIndex("ArrowLeft", 1, 3)).toBe(0);
  });
  it("Home and End jump to extremes", () => {
    expect(nextTabIndex("Home", 2, 3)).toBe(0);
    expect(nextTabIndex("End", 0, 3)).toBe(2);
  });
  it("non-navigation key returns current", () => {
    expect(nextTabIndex("Enter", 1, 3)).toBe(1);
  });
});

// =====================================================================
// Fix 4 — layer state toggles
// =====================================================================
describe("toggleLayer", () => {
  it("toggles a single layer immutably", () => {
    const next = toggleLayer(DEFAULT_LAYERS, "radius");
    expect(next.radius).toBe(false);
    expect(next.epicenter).toBe(true);
    expect(next.events).toBe(true);
    expect(DEFAULT_LAYERS.radius).toBe(true); // original untouched
  });
});

// =====================================================================
// T2-101 — backend snapshot alias compatibility
// =====================================================================
describe("parseStateSnapshot backend aliases", () => {
  function memorySnapshot(memory: Record<string, unknown>): MissionStateSnapshot {
    return parseStateSnapshot({
      status: "completed",
      scenario: { name: "S", description: "d", agents: [], event_count: 0, events: [], context: {} },
      memory,
    }) as MissionStateSnapshot;
  }

  it("accepts recent_events as the event source when events is absent", () => {
    const snap = memorySnapshot({ recent_events: [baseEvent({ title: "R" })] });
    expect(snap.memory?.events).toHaveLength(1);
    expect(snap.memory?.events?.[0].title).toBe("R");
  });

  it("accepts latest_plan when plan_history is absent", () => {
    const snap = memorySnapshot({ latest_plan: basePlan({ version: 9, overall_risk: "HIGH" }) });
    expect(snap.memory?.plan_history).toHaveLength(1);
    expect(snap.memory?.plan_history?.[0].version).toBe(9);
  });

  it("preserves current_risk", () => {
    const snap = memorySnapshot({ current_risk: "CRITICAL" });
    expect(snap.memory?.current_risk).toBe("CRITICAL");
  });

  it("still supports documented canonical fields", () => {
    const snap = memorySnapshot({
      events: [baseEvent({ title: "C" })],
      plan_history: [basePlan({ version: 3 })],
    });
    expect(snap.memory?.events?.[0].title).toBe("C");
    expect(snap.memory?.plan_history?.[0].version).toBe(3);
  });

  it("merges canonical + alias without dropping either", () => {
    const snap = memorySnapshot({
      events: [baseEvent({ title: "C" })],
      recent_events: [baseEvent({ title: "R" })],
    });
    const titles = snap.memory?.events?.map((e) => e.title) ?? [];
    expect(titles).toContain("C");
    expect(titles).toContain("R");
    expect(snap.memory?.events).toHaveLength(2);
  });

  it("returns undefined memory collections when no history fields exist", () => {
    const snap = memorySnapshot({ version: 1 });
    expect(snap.memory?.events).toBeUndefined();
    expect(snap.memory?.plan_history).toBeUndefined();
  });
});

// =====================================================================
// Parser entity rejections (defensive)
// =====================================================================
describe("entity parsers", () => {
  it("parseEvent rejects non-object", () => {
    expect(parseEvent(null)).toBeNull();
    expect(parseEvent("x")).toBeNull();
  });
  it("parseAgentResponse requires callsign", () => {
    expect(parseAgentResponse({ analysis: "x" })).toBeNull();
  });
  it("parsePlan tolerates missing fields", () => {
    const plan = parsePlan({ version: 2, timestamp: "t", overall_risk: "LOW", actions: ["a"], reasoning: "r", confidence: 0.5 });
    expect(plan?.version).toBe(2);
  });
});
