// Mission Control — typed network and UI models.
// Types are derived from docs/FRONTEND_INTEGRATION.md. Network boundaries use
// `unknown` and are narrowed/validated in lib/api.ts and lib/mission-reducer.ts.
// No `any` is used anywhere in the app.

export type EventSeverity = "low" | "medium" | "high" | "critical";

export type OverallRisk = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";

export type RuntimeStatus = "idle" | "active" | "stabilized" | "error";

export type AgentLifecycle = "idle" | "thinking" | "ready";

export type PlanChangeEmphasis = "none" | "changed";

// Raw event metadata is untrusted; we only read finite lat/lon at the map layer.
export type EventMetadata = Record<string, unknown>;

export interface MissionEvent {
  timestamp: string;
  event_type: string;
  severity: EventSeverity;
  title: string;
  description: string;
  affected_agents: string[];
  metadata?: EventMetadata;
  delay_seconds?: number;
}

export interface AgentResponse {
  agent_name: string;
  callsign: string;
  timestamp: string;
  analysis: string;
  recommendation: string;
  confidence: number;
  priority_change?: string | null;
  resources_needed?: string[] | null;
  risk_score?: number | null;
  citation_score?: number | null;
  cited_data?: string[] | null;
  missing_data?: string[] | null;
  // Optional stable id supplied by the backend for deduplication.
  id?: string;
}

export interface MissionPlan {
  version: number;
  timestamp: string;
  overall_risk: OverallRisk;
  actions: string[];
  reasoning: string;
  confidence: number;
  // Optional stable id for deduplication.
  id?: string;
}

export interface EarthquakeContext {
  magnitude: number;
  depth_km: number;
  lat: number;
  lon: number;
  place: string;
  tsunami: boolean;
  alert_level?: string;
  source: string;
  usgs_id: string;
}

export interface SeismicSwarmItem {
  magnitude: number;
  place: string;
  depth_km: number;
  tsunami: boolean;
}

export interface HospitalContext {
  name: string;
  beds: number;
  emergency: boolean;
  // Optional real coordinates; absent in current backend payloads.
  lat?: number;
  lon?: number;
}

export interface RoadContext {
  name: string;
  type: string;
  // Optional real geometry; absent in current backend payloads.
  coordinates?: [number, number][];
}

export interface InfrastructureContext {
  hospital_count: number;
  total_beds: number;
  building_count: number;
  major_roads: RoadContext[];
  hospitals: HospitalContext[];
}

export interface WeatherContext {
  temperature_c: number;
  humidity: number;
  wind_speed_ms: number;
  description: string;
  is_night: boolean;
  rain_1h_mm: number;
  visibility_m: number;
  risk_factors: string[];
}

export interface MissionContext {
  earthquake?: EarthquakeContext;
  seismic_swarm?: SeismicSwarmItem[];
  infrastructure?: InfrastructureContext;
  weather?: WeatherContext;
  // Allow additional context keys without widening to `any`.
  [key: string]: unknown;
}

export interface ScenarioDefinition {
  name: string;
  description: string;
  agents: string[];
  event_count: number;
  events: MissionEvent[];
  context?: MissionContext;
}

export interface AgentSnapshot {
  name: string;
  callsign: string;
  status: "idle" | "thinking";
  last_output: string | null;
}

// GET /api/state snapshot.
export interface MissionStateSnapshot {
  status: "running" | "idle" | "completed" | "error";
  scenario?: ScenarioDefinition;
  memory?: {
    version?: number;
    current_risk?: OverallRisk;
    plan_history?: MissionPlan[];
    events?: MissionEvent[];
    // Optional agent responses persisted by the backend; merged without
    // overwriting newer live responses.
    responses?: AgentResponse[];
    [key: string]: unknown;
  };
  agents?: AgentSnapshot[];
}

// WebSocket discriminated union.
export type ServerMessage =
  | { type: "mission_started"; data: { scenario: ScenarioDefinition; event_count: number } }
  | { type: "event"; data: MissionEvent }
  | { type: "agent_response"; data: AgentResponse }
  | { type: "mission_plan"; data: MissionPlan }
  | { type: "mission_complete"; data: { status: string; plan_version?: number } }
  | { type: "error"; data: { message: string } };

export type ServerMessageType = ServerMessage["type"];

// Resolved agent view used by the UI (merges snapshot + live lifecycle).
export interface AgentView {
  callsign: string;
  name: string;
  lifecycle: AgentLifecycle;
  last_analysis: string | null;
  confidence: number | null;
  // `ready` is set after the agent has produced at least one response.
  has_responded: boolean;
}

export interface FeedItem {
  id: string;
  kind: "event" | "response" | "plan" | "system";
  timestamp: string;
  label: string;
}

// Map layer visibility toggles. Only layers with real geometry are exposed;
// hospital/road toggles are intentionally absent until coordinates exist.
export interface LayerVisibility {
  epicenter: boolean;
  radius: boolean;
  events: boolean;
}

export interface MissionState {
  connection: ConnectionStatus;
  runtime: RuntimeStatus;
  scenario: ScenarioDefinition | null;
  context: MissionContext | null;
  events: MissionEvent[];
  // Keyed by callsign for O(1) updates.
  agents: Record<string, AgentView>;
  // Compound dedupe keys for live messages.
  seenEventKeys: Set<string>;
  seenResponseKeys: Set<string>;
  seenPlanKeys: Set<string>;
  currentPlan: MissionPlan | null;
  planHistory: MissionPlan[];
  feed: FeedItem[];
  latestFeedItem: FeedItem | null;
  errorMessage: string | null;
}
