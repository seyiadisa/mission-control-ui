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

// Merge helper: combine two arrays by a stable key, preserving order (live
// entries first, then any unique snapshot entries) and deduping by key.
function mergeByKey<T>(
  live: T[],
  snapshotItems: T[] | undefined,
  key: (item: T) => string,
): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const item of live) {
    const k = key(item);
    if (!seen.has(k)) {
      seen.add(k);
      merged.push(item);
    }
  }
  if (snapshotItems) {
    for (const item of snapshotItems) {
      const k = key(item);
      if (!seen.has(k)) {
        seen.add(k);
        merged.push(item);
      }
    }
  }
  return merged;
}

// Choose the newest valid plan: prefer the greater version, then the greater
// timestamp as a safe tie-breaker.
function newestPlan(plans: MissionPlan[]): MissionPlan | null {
  if (plans.length === 0) return null;
  return plans.reduce((best, p) => {
    if (p.version > best.version) return p;
    if (p.version === best.version && p.timestamp > best.timestamp) return p;
    return best;
  });
}

// Merge an agent view, never regressing a ready agent back to idle and never
// overwriting a newer live response.
function mergeAgent(
  live: AgentView | undefined,
  snap: AgentView | undefined,
): AgentView {
  const base = live ?? snap;
  if (!base) {
    return {
      callsign: snap?.callsign ?? live?.callsign ?? "",
      name: snap?.name ?? live?.name ?? "",
      lifecycle: "idle",
      last_analysis: null,
      confidence: null,
      has_responded: false,
    };
  }
  // Live takes precedence for response state; snapshot only fills gaps.
  if (live && live.has_responded) return live;
  if (snap && snap.has_responded) return snap;
  return base;
}

function applySnapshot(state: MissionState, snapshot: MissionStateSnapshot): MissionState {
  // Always take the scenario from the snapshot when present (it is the source of
  // truth for configuration); otherwise keep what the socket established.
  const scenario = snapshot.scenario ?? state.scenario;
  const context = scenario?.context ?? state.context;

  // Merge events: live events (with their dedup keys) first, then any unique
  // snapshot events. This prevents a late snapshot from removing newer events.
  const mergedEvents = mergeByKey(
    state.events,
    snapshot.memory?.events,
    eventKey,
  ).sort((a, b) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0));

  // Merge plan history by stable key (id, then version:timestamp).
  const mergedPlans = mergeByKey(
    state.planHistory,
    snapshot.memory?.plan_history,
    planKey,
  ).sort((a, b) => (a.version - b.version) || (a.timestamp < b.timestamp ? -1 : 1));

  const currentPlan = newestPlan(mergedPlans) ?? state.currentPlan;

  // Merge agent views: snapshot seeds identities/status; live responses win.
  const snapshotAgents = new Map<string, AgentView>();
  if (snapshot.agents) {
    for (const a of snapshot.agents) {
      const view: AgentView = {
        callsign: a.callsign,
        name: a.name,
        lifecycle: a.status === "thinking" ? "thinking" : "idle",
        last_analysis: a.last_output,
        confidence: null,
        has_responded: a.status === "thinking" ? false : false,
      };
      snapshotAgents.set(a.callsign, view);
    }
  }
  // Include scenario agents so freshly-seeded agents are represented.
  if (scenario?.agents) {
    for (const callsign of scenario.agents) {
      if (!snapshotAgents.has(callsign)) {
        snapshotAgents.set(callsign, {
          callsign,
          name: callsign,
          lifecycle: "idle",
          last_analysis: null,
          confidence: null,
          has_responded: false,
        });
      }
    }
  }
  const mergedAgents: Record<string, AgentView> = {};
  const callsigns = new Set<string>([
    ...Object.keys(state.agents),
    ...snapshotAgents.keys(),
  ]);
  for (const callsign of callsigns) {
    mergedAgents[callsign] = mergeAgent(state.agents[callsign], snapshotAgents.get(callsign));
  }

  // Merge agent responses from snapshot.memory.responses (if the backend
  // returns them) by their composite key, without overwriting a newer live one.
  const mergedResponses: AgentResponse[] = [];
  const liveResponseKeys = new Set(state.feed.filter((f) => f.kind === "response").map((f) => f.id));
  if (snapshot.memory?.responses) {
    for (const r of snapshot.memory.responses) {
      const k = responseKey(r);
      if (!liveResponseKeys.has(`resp-${k}`) && !state.seenResponseKeys.has(k)) {
        mergedResponses.push(r);
      }
    }
  }

  // Rebuild dedupe sets from the merged collections so subsequent socket
  // duplicates remain suppressed.
  const seenEventKeys = new Set<string>(mergedEvents.map(eventKey));
  const seenPlanKeys = new Set<string>(mergedPlans.map(planKey));
  const seenResponseKeys = new Set<string>([
    ...state.seenResponseKeys,
    ...mergedResponses.map(responseKey),
  ]);

  const runtime: RuntimeStatus =
    snapshot.status === "completed"
      ? "stabilized"
      : snapshot.status === "error"
        ? "error"
        : mergedEvents.length > 0 || mergedPlans.length > 0
          ? "active"
          : state.runtime;

  // Apply merged snapshot responses into the agent views without regression.
  const agents = mergedResponses.length > 0
    ? applyMergedResponses(mergedAgents, mergedResponses)
    : mergedAgents;

  return {
    ...state,
    scenario,
    context,
    agents,
    events: mergedEvents,
    planHistory: mergedPlans,
    currentPlan,
    runtime,
    seenEventKeys,
    seenPlanKeys,
    seenResponseKeys,
    errorMessage: null,
  };
}

// Apply snapshot-only responses to agent views (a response from the snapshot
// that has no newer live equivalent). Never marks a ready agent as idle.
function applyMergedResponses(
  agents: Record<string, AgentView>,
  responses: AgentResponse[],
): Record<string, AgentView> {
  const next = { ...agents };
  for (const r of responses) {
    const existing = next[r.callsign];
    next[r.callsign] = {
      callsign: r.callsign,
      name: r.agent_name || existing?.name || r.callsign,
      lifecycle: "ready",
      last_analysis: r.analysis,
      confidence: Number.isFinite(r.confidence) ? r.confidence : existing?.confidence ?? null,
      has_responded: true,
    };
  }
  return next;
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
