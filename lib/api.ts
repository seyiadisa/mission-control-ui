// REST client + network-boundary validation for Mission Control.
// All payloads cross `unknown` here and are narrowed before use. No `any`.

import type {
  AgentResponse,
  AgentSnapshot,
  EventSeverity,
  MissionEvent,
  MissionPlan,
  MissionStateSnapshot,
  OverallRisk,
  ScenarioDefinition,
} from "./types";
import { RESTART_ENDPOINT, STATE_ENDPOINT } from "./config";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const SEVERITIES: EventSeverity[] = ["low", "medium", "high", "critical"];
const RISKS: OverallRisk[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

function parseSeverity(value: unknown): EventSeverity {
  return SEVERITIES.includes(value as EventSeverity)
    ? (value as EventSeverity)
    : "medium";
}

function parseRisk(value: unknown): OverallRisk {
  return RISKS.includes(value as OverallRisk) ? (value as OverallRisk) : "MEDIUM";
}

export function parseEvent(value: unknown): MissionEvent | null {
  if (!isObject(value)) return null;
  return {
    timestamp: asString(value.timestamp),
    event_type: asString(value.event_type),
    severity: parseSeverity(value.severity),
    title: asString(value.title),
    description: asString(value.description),
    affected_agents: Array.isArray(value.affected_agents)
      ? value.affected_agents.filter((a): a is string => typeof a === "string")
      : [],
    metadata: isObject(value.metadata)
      ? (value.metadata as MissionEvent["metadata"])
      : undefined,
    delay_seconds: asFiniteNumber(value.delay_seconds) ?? undefined,
  };
}

export function parseAgentResponse(value: unknown): AgentResponse | null {
  if (!isObject(value)) return null;
  const callsign = asString(value.callsign);
  if (!callsign) return null;
  return {
    agent_name: asString(value.agent_name),
    callsign,
    timestamp: asString(value.timestamp),
    analysis: asString(value.analysis),
    recommendation: asString(value.recommendation),
    confidence: asNumber(value.confidence),
    priority_change:
      value.priority_change === null
        ? null
        : typeof value.priority_change === "string"
          ? value.priority_change
          : null,
    resources_needed: Array.isArray(value.resources_needed)
      ? value.resources_needed.filter((r): r is string => typeof r === "string")
      : null,
    risk_score: asFiniteNumber(value.risk_score),
    citation_score: asFiniteNumber(value.citation_score),
    cited_data: Array.isArray(value.cited_data)
      ? value.cited_data.filter((c): c is string => typeof c === "string")
      : null,
    missing_data: Array.isArray(value.missing_data)
      ? value.missing_data.filter((m): m is string => typeof m === "string")
      : null,
    id: typeof value.id === "string" ? value.id : undefined,
  };
}

export function parsePlan(value: unknown): MissionPlan | null {
  if (!isObject(value)) return null;
  return {
    version: asNumber(value.version),
    timestamp: asString(value.timestamp),
    overall_risk: parseRisk(value.overall_risk),
    actions: Array.isArray(value.actions)
      ? value.actions.filter((a): a is string => typeof a === "string")
      : [],
    reasoning: asString(value.reasoning),
    confidence: asNumber(value.confidence),
    id: typeof value.id === "string" ? value.id : undefined,
  };
}

export function parseScenario(value: unknown): ScenarioDefinition | null {
  if (!isObject(value)) return null;
  const rawEvents = Array.isArray(value.events) ? value.events : [];
  const events: MissionEvent[] = [];
  for (const e of rawEvents) {
    const parsed = parseEvent(e);
    if (parsed) events.push(parsed);
  }
  const context = isObject(value.context) ? value.context : undefined;
  return {
    name: asString(value.name),
    description: asString(value.description),
    agents: Array.isArray(value.agents)
      ? value.agents.filter((a): a is string => typeof a === "string")
      : [],
    event_count: asNumber(value.event_count, events.length),
    events,
    context,
  };
}

export function parseAgentSnapshot(value: unknown): AgentSnapshot | null {
  if (!isObject(value)) return null;
  const callsign = asString(value.callsign);
  if (!callsign) return null;
  return {
    name: asString(value.name),
    callsign,
    status: value.status === "thinking" ? "thinking" : "idle",
    last_output: typeof value.last_output === "string" ? value.last_output : null,
  };
}

// Validate the GET /api/state snapshot. Returns null only on a malformed body.
export function parseStateSnapshot(value: unknown): MissionStateSnapshot | null {
  if (!isObject(value)) return null;
  const agents = Array.isArray(value.agents)
    ? value.agents
        .map(parseAgentSnapshot)
        .filter((a): a is AgentSnapshot => a !== null)
    : [];
  return {
    status: value.status === "completed" || value.status === "error" || value.status === "idle"
      ? value.status
      : "running",
    scenario: isObject(value.scenario) ? parseScenario(value.scenario) ?? undefined : undefined,
    agents,
    memory: isObject(value.memory)
      ? {
          version: asNumber(value.memory.version),
          current_risk: parseRisk(value.memory.current_risk),
          plan_history: Array.isArray(value.memory.plan_history)
            ? value.memory.plan_history
                .map(parsePlan)
                .filter((p): p is MissionPlan => p !== null)
            : undefined,
          events: Array.isArray(value.memory.events)
            ? value.memory.events
                .map(parseEvent)
                .filter((e): e is MissionEvent => e !== null)
            : undefined,
        }
      : undefined,
  };
}

// Fetches the current mission snapshot for hydration on load and reconnect.
export async function fetchMissionState(
  signal?: AbortSignal,
): Promise<MissionStateSnapshot | null> {
  try {
    const res = await fetch(STATE_ENDPOINT, {
      signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return parseStateSnapshot(data);
  } catch {
    // Network or parse failure: caller retains last valid state.
    return null;
  }
}

// POSTs a restart request. Resolves true on 2xx, false otherwise.
export async function requestRestart(signal?: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch(RESTART_ENDPOINT, {
      method: "POST",
      signal,
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}
