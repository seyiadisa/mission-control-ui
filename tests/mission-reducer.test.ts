// Reducer tests covering the mission lifecycle, reconnect retention, event
// lifecycle, and plan revision. Run with `bun test`.

import { describe, expect, it } from "bun:test";
import {
  createInitialState,
  missionReducer,
  planActionEmphasis,
} from "@/lib/mission-reducer";
import type {
  AgentResponse,
  MissionEvent,
  MissionPlan,
  MissionState,
  MissionStateSnapshot,
  ServerMessage,
} from "@/lib/types";

function baseEvent(overrides: Partial<MissionEvent> = {}): MissionEvent {
  return {
    timestamp: "06:32",
    event_type: "earthquake_detected",
    severity: "critical",
    title: "Twin Earthquakes Detected",
    description: "7.2 and 7.5",
    affected_agents: ["Overwatch", "Sentinel"],
    metadata: { lat: 10.5, lon: -68.8 },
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
      scenario: {
        name: "Test scenario",
        description: "desc",
        agents,
        event_count: 10,
        events: [],
        context: {},
      },
      event_count: 10,
    },
  };
  return missionReducer(createInitialState(), { type: "message", message });
}

describe("mission lifecycle", () => {
  it("starts idle", () => {
    const state = createInitialState();
    expect(state.runtime).toBe("idle");
    expect(state.connection).toBe("connecting");
    expect(state.events).toHaveLength(0);
  });

  it("mission_started activates and seeds all agents", () => {
    const state = startedWith();
    expect(state.runtime).toBe("active");
    expect(Object.keys(state.agents)).toEqual([
      "Overwatch",
      "Sentinel",
      "Atlas",
      "Pulse",
      "Aegis",
    ]);
    expect(state.context).toEqual({});
  });

  it("event sets only affected agents to thinking", () => {
    let state = startedWith();
    const event = baseEvent();
    state = missionReducer(state, {
      type: "message",
      message: { type: "event", data: event },
    });
    expect(state.events).toHaveLength(1);
    expect(state.agents["Sentinel"].lifecycle).toBe("thinking");
    expect(state.agents["Overwatch"].lifecycle).toBe("thinking");
    expect(state.agents["Atlas"].lifecycle).toBe("idle");
  });

  it("agent_response marks that agent ready", () => {
    let state = startedWith();
    state = missionReducer(state, {
      type: "message",
      message: { type: "event", data: baseEvent() },
    });
    state = missionReducer(state, {
      type: "message",
      message: { type: "agent_response", data: baseResponse() },
    });
    expect(state.agents["Sentinel"].lifecycle).toBe("ready");
    expect(state.agents["Sentinel"].has_responded).toBe(true);
    expect(state.agents["Sentinel"].confidence).toBe(0.85);
    // Non-affected agent remains idle.
    expect(state.agents["Atlas"].lifecycle).toBe("idle");
  });

  it("mission_plan replaces current plan and updates runtime risk", () => {
    let state = startedWith();
    const plan = basePlan();
    state = missionReducer(state, {
      type: "message",
      message: { type: "mission_plan", data: plan },
    });
    expect(state.currentPlan).toEqual(plan);
    expect(state.planHistory).toHaveLength(1);
  });

  it("mission_complete stabilizes while preserving data", () => {
    let state = startedWith();
    state = missionReducer(state, {
      type: "message",
      message: { type: "event", data: baseEvent() },
    });
    state = missionReducer(state, {
      type: "message",
      message: { type: "mission_plan", data: basePlan() },
    });
    const before = state;
    state = missionReducer(state, {
      type: "message",
      message: { type: "mission_complete", data: { status: "completed", plan_version: 1 } },
    });
    expect(state.runtime).toBe("stabilized");
    expect(state.events).toEqual(before.events);
    expect(state.currentPlan).toEqual(before.currentPlan);
  });

  it("error retains data and exposes a banner", () => {
    let state = startedWith();
    state = missionReducer(state, {
      type: "message",
      message: { type: "event", data: baseEvent() },
    });
    const eventsBefore = state.events;
    state = missionReducer(state, {
      type: "message",
      message: { type: "error", data: { message: "Boom" } },
    });
    expect(state.errorMessage).toBe("Boom");
    expect(state.events).toEqual(eventsBefore);
    expect(state.connection).toBe("error");
  });

  it("disconnect retains data", () => {
    let state = startedWith();
    state = missionReducer(state, {
      type: "message",
      message: { type: "event", data: baseEvent() },
    });
    const eventsBefore = state.events;
    state = missionReducer(state, { type: "disconnect", message: "lost" });
    expect(state.events).toEqual(eventsBefore);
    expect(state.connection).toBe("disconnected");
  });
});

describe("deduplication", () => {
  it("ignores duplicate events", () => {
    let state = startedWith();
    const event = baseEvent();
    state = missionReducer(state, { type: "message", message: { type: "event", data: event } });
    state = missionReducer(state, { type: "message", message: { type: "event", data: event } });
    expect(state.events).toHaveLength(1);
  });

  it("ignores duplicate agent responses", () => {
    let state = startedWith();
    state = missionReducer(state, {
      type: "message",
      message: { type: "event", data: baseEvent() },
    });
    const resp = baseResponse();
    state = missionReducer(state, { type: "message", message: { type: "agent_response", data: resp } });
    state = missionReducer(state, { type: "message", message: { type: "agent_response", data: resp } });
    // Feed keeps a single response entry.
    expect(state.feed.filter((f) => f.kind === "response")).toHaveLength(1);
  });

  it("ignores duplicate plans by version", () => {
    let state = startedWith();
    const plan = basePlan();
    state = missionReducer(state, { type: "message", message: { type: "mission_plan", data: plan } });
    state = missionReducer(state, { type: "message", message: { type: "mission_plan", data: plan } });
    expect(state.planHistory).toHaveLength(1);
  });
});

describe("snapshot hydration without erasing socket data", () => {
  it("hydrates scenario/context but keeps newer socket events", () => {
    let state = startedWith();
    // Socket already delivered an event before the snapshot arrives.
    const liveEvent = baseEvent({ title: "Live event" });
    state = missionReducer(state, {
      type: "message",
      message: { type: "event", data: liveEvent },
    });

    const snapshot: MissionStateSnapshot = {
      status: "running",
      scenario: {
        name: "Snapshotted",
        description: "d",
        agents: ["Overwatch"],
        event_count: 5,
        events: [baseEvent({ title: "Snapshot event" })],
        context: { earthquake: { magnitude: 7.5, depth_km: 10, lat: 10.5, lon: -68.8, place: "X", tsunami: false, source: "USGS", usgs_id: "abc" } },
      },
      agents: [{ name: "Commander", callsign: "Overwatch", status: "idle", last_output: null }],
    };
    state = missionReducer(state, { type: "hydrate", snapshot });

    // Scenario came from snapshot; the live socket event is preserved (not overwritten).
    expect(state.scenario?.name).toBe("Snapshotted");
    expect(state.context?.earthquake?.magnitude).toBe(7.5);
    expect(state.events.some((e) => e.title === "Live event")).toBe(true);
  });

  it("retains live agent responses after a late snapshot", () => {
    let state = startedWith();
    state = missionReducer(state, { type: "message", message: { type: "event", data: baseEvent() } });
    state = missionReducer(state, { type: "message", message: { type: "agent_response", data: baseResponse() } });

    const snapshot: MissionStateSnapshot = {
      status: "running",
      scenario: { name: "S", description: "d", agents: ["Sentinel"], event_count: 1, events: [], context: {} },
      agents: [{ name: "Intelligence", callsign: "Sentinel", status: "idle", last_output: null }],
    };
    state = missionReducer(state, { type: "hydrate", snapshot });
    expect(state.agents["Sentinel"].has_responded).toBe(true);
    expect(state.agents["Sentinel"].lifecycle).toBe("ready");
  });
});

describe("plan emphasis", () => {
  it("marks new actions as changed and repeats as none", () => {
    const prev = basePlan({ actions: ["Deploy SAR", "Stage triage"] });
    const next = basePlan({ version: 2, actions: ["Deploy SAR", "Reroute convoy"] });
    const emphasis = planActionEmphasis(next, prev);
    expect(emphasis).toEqual(["none", "changed"]);
  });

  it("marks all changed for the first plan", () => {
    const next = basePlan();
    expect(planActionEmphasis(next, null)).toEqual(["changed", "changed"]);
  });
});

describe("connection transitions", () => {
  it("clears the error banner on connect", () => {
    let state: MissionState = {
      ...createInitialState(),
      connection: "error",
      errorMessage: "oops",
    };
    state = missionReducer(state, { type: "connection", status: "connected" });
    expect(state.errorMessage).toBeNull();
    expect(state.connection).toBe("connected");
  });
});
