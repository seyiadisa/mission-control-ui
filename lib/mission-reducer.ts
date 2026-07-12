// Mission state reducer. Normalizes both REST hydration and WebSocket messages
// through one path so there is a single source of truth for UI state.
//
// Design rules (from .codex/implementation.md):
// - Hydrate snapshots WITHOUT erasing newer socket data.
// - `mission_started` resets prior mission data and loads the scenario.
// - `event` appends/dedupes and sets only `affected_agents` to thinking.
// - `agent_response` updates the matching agent and marks it ready.
// - `mission_plan` replaces the current plan; changed actions get transient emphasis.
// - `mission_complete` sets stabilized while preserving data.
// - `error`/disconnect retains data and exposes a banner message.

import type {
  AgentResponse,
  AgentView,
  ConnectionStatus,
  FeedItem,
  MissionEvent,
  MissionPlan,
  MissionState,
  MissionStateSnapshot,
  PlanChangeEmphasis,
  RuntimeStatus,
  ScenarioDefinition,
  ServerMessage,
} from "./types";

export function createInitialState(): MissionState {
  return {
    connection: "connecting",
    runtime: "idle",
    scenario: null,
    context: null,
    events: [],
    agents: {},
    seenEventKeys: new Set<string>(),
    seenResponseKeys: new Set<string>(),
    seenPlanKeys: new Set<string>(),
    currentPlan: null,
    planHistory: [],
    feed: [],
    latestFeedItem: null,
    errorMessage: null,
    snapshotGeneration: 0,
  };
}

// Stable, documented composite key for events when backend ids are absent.
function eventKey(event: MissionEvent): string {
  return `${event.timestamp}:${event.event_type}:${event.title}`;
}

// Agent responses have no backend id guaranteed; use a composite key.
function responseKey(r: AgentResponse): string {
  if (r.id) return r.id;
  return `${r.callsign}:${r.timestamp}:${r.agent_name}`;
}

function planKey(p: MissionPlan): string {
  if (p.id) return p.id;
  return `v${p.version}:${p.timestamp}`;
}

function pushFeed(feed: FeedItem[], item: FeedItem): FeedItem[] {
  return [item, ...feed].slice(0, 50);
}

// Build the agent view map from a scenario + any snapshot agent statuses.
function seedAgents(
  scenario: ScenarioDefinition | null,
  snapshotAgents: { callsign: string; name: string; lifecycle: AgentView["lifecycle"] }[] = [],
): Record<string, AgentView> {
  const agents: Record<string, AgentView> = {};
  const fromSnapshot = new Map(snapshotAgents.map((a) => [a.callsign, a]));
  const callsigns = new Set<string>(scenario?.agents ?? []);
  for (const s of fromSnapshot.values()) callsigns.add(s.callsign);
  for (const callsign of callsigns) {
    const snap = fromSnapshot.get(callsign);
    agents[callsign] = {
      callsign,
      name: snap?.name ?? callsign,
      lifecycle: snap?.lifecycle ?? "idle",
      last_analysis: null,
      confidence: null,
      has_responded: false,
    };
  }
  return agents;
}

function applySnapshot(state: MissionState, snapshot: MissionStateSnapshot): MissionState {
  // Preserve newer socket data if a socket already advanced past the snapshot.
  const scenario = snapshot.scenario ?? state.scenario;
  const context = scenario?.context ?? state.context;

  const baseAgents = seedAgents(scenario, []);
  if (snapshot.agents) {
    for (const a of snapshot.agents) {
      baseAgents[a.callsign] = {
        ...(baseAgents[a.callsign] ?? {
          callsign: a.callsign,
          name: a.name,
          lifecycle: "idle" as const,
          last_analysis: null,
          confidence: null,
          has_responded: false,
        }),
        name: a.name,
        lifecycle: a.status === "thinking" ? "thinking" : "idle",
        last_analysis: a.last_output,
      };
    }
  }
  // Merge live agent views that have already produced responses.
  for (const [callsign, live] of Object.entries(state.agents)) {
    if (live.has_responded) baseAgents[callsign] = live;
  }

  const events = snapshot.memory?.events ?? state.events;
  const planHistory = snapshot.memory?.plan_history ?? state.planHistory;
  const currentPlan = planHistory[planHistory.length - 1] ?? state.currentPlan;

  const runtime: RuntimeStatus =
    snapshot.status === "completed"
      ? "stabilized"
      : snapshot.status === "error"
        ? "error"
        : events.length > 0 || planHistory.length > 0
          ? "active"
          : state.runtime;

  return {
    ...state,
    scenario,
    context,
    agents: baseAgents,
    events,
    planHistory,
    currentPlan,
    runtime,
    errorMessage: null,
    snapshotGeneration: state.snapshotGeneration + 1,
  };
}

function handleMessage(state: MissionState, message: ServerMessage): MissionState {
  switch (message.type) {
    case "mission_started": {
      const scenario = message.data.scenario;
      return {
        ...state,
        runtime: "active",
        scenario,
        context: scenario.context ?? null,
        events: [],
        seenEventKeys: new Set<string>(),
        seenResponseKeys: new Set<string>(),
        seenPlanKeys: new Set<string>(),
        currentPlan: null,
        planHistory: [],
        feed: [],
        latestFeedItem: null,
        agents: seedAgents(scenario),
        errorMessage: null,
      };
    }

    case "event": {
      const event = message.data;
      const key = eventKey(event);
      if (state.seenEventKeys.has(key)) return state;
      const seenEventKeys = new Set(state.seenEventKeys);
      seenEventKeys.add(key);

      const agents = { ...state.agents };
      for (const affected of event.affected_agents) {
        const callsign = affected;
        const existing = agents[callsign];
        agents[callsign] = {
          callsign,
          name: existing?.name ?? callsign,
          lifecycle: "thinking",
          last_analysis: existing?.last_analysis ?? null,
          confidence: existing?.confidence ?? null,
          has_responded: existing?.has_responded ?? false,
        };
      }

      const feedItem: FeedItem = {
        id: `event-${key}`,
        kind: "event",
        timestamp: event.timestamp,
        label: event.title,
      };

      return {
        ...state,
        runtime: state.runtime === "stabilized" ? state.runtime : "active",
        events: [...state.events, event],
        seenEventKeys,
        agents,
        feed: pushFeed(state.feed, feedItem),
        latestFeedItem: feedItem,
      };
    }

    case "agent_response": {
      const response = message.data;
      const key = responseKey(response);
      if (state.seenResponseKeys.has(key)) return state;
      const seenResponseKeys = new Set(state.seenResponseKeys);
      seenResponseKeys.add(key);

      const prev = state.agents[response.callsign];
      const agent: AgentView = {
        callsign: response.callsign,
        name: response.agent_name || prev?.name || response.callsign,
        lifecycle: "ready",
        last_analysis: response.analysis,
        confidence: Number.isFinite(response.confidence) ? response.confidence : null,
        has_responded: true,
      };
      const agents = { ...state.agents, [response.callsign]: agent };

      const feedItem: FeedItem = {
        id: `resp-${key}`,
        kind: "response",
        timestamp: response.timestamp,
        label: `${response.callsign}: ${response.recommendation}`,
      };

      return {
        ...state,
        agents,
        seenResponseKeys,
        feed: pushFeed(state.feed, feedItem),
        latestFeedItem: feedItem,
      };
    }

    case "mission_plan": {
      const plan = message.data;
      const key = planKey(plan);
      if (state.seenPlanKeys.has(key)) return state;
      const seenPlanKeys = new Set(state.seenPlanKeys);
      seenPlanKeys.add(key);

      const feedItem: FeedItem = {
        id: `plan-${key}`,
        kind: "plan",
        timestamp: plan.timestamp,
        label: `PLAN v${plan.version} — RISK ${plan.overall_risk}`,
      };

      return {
        ...state,
        currentPlan: plan,
        planHistory: [...state.planHistory, plan],
        seenPlanKeys,
        // Store transient emphasis via a non-persistent field on the plan object.
        agents: state.agents,
        feed: pushFeed(state.feed, feedItem),
        latestFeedItem: feedItem,
      };
    }

    case "mission_complete": {
      return {
        ...state,
        runtime: "stabilized",
        errorMessage: null,
      };
    }

    case "error": {
      return {
        ...state,
        connection: "error",
        errorMessage: message.data.message || "An unknown error occurred.",
      };
    }

    default:
      return state;
  }
}

// External action types used by the hook (connection lifecycle, hydration).
export type MissionAction =
  | { type: "message"; message: ServerMessage }
  | { type: "hydrate"; snapshot: MissionStateSnapshot }
  | { type: "connection"; status: ConnectionStatus }
  | { type: "disconnect"; message?: string }
  | { type: "reset" };

export function missionReducer(state: MissionState, action: MissionAction): MissionState {
  switch (action.type) {
    case "message":
      return handleMessage(state, action.message);
    case "hydrate":
      return applySnapshot(state, action.snapshot);
    case "connection":
      return {
        ...state,
        connection: action.status,
        // Clear a transient error banner once a successful connection is made.
        errorMessage:
          action.status === "connected" ? null : state.errorMessage,
      };
    case "disconnect":
      return {
        ...state,
        connection: "disconnected",
        // Retain all operational data; only surface a non-destructive banner.
        errorMessage:
          action.message ?? state.errorMessage ?? "Connection lost. Retaining last state.",
      };
    case "reset":
      return createInitialState();
    default:
      return state;
  }
}

// Helper used by the planner UI to know which actions are newly changed.
export function planActionEmphasis(
  plan: MissionPlan | null,
  prev: MissionPlan | null,
): PlanChangeEmphasis[] {
  if (!plan) return [];
  const prevActions = new Set(prev?.actions ?? []);
  return plan.actions.map((a) => (prevActions.has(a) ? "none" : "changed"));
}
