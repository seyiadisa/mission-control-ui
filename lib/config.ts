// Central configuration for Mission Control. All backend URLs live here so
// components never scatter production URLs. Mapbox reads from a public env var
// and must never be committed.

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://mission-ctrl.vaporwvre.sbs";

export const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ?? "wss://mission-ctrl.vaporwvre.sbs/ws";

export const RESTART_ENDPOINT = `${API_BASE_URL}/api/simulations/demo/restart`;

export const STATE_ENDPOINT = `${API_BASE_URL}/api/state`;

// Mapbox access token. Absent by default — the UI renders a MapUnavailable
// boundary instead of crashing when this is missing.
export const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";

export const HAS_MAPBOX_TOKEN = MAPBOX_TOKEN.length > 0;

// The 100km impact radius is a documented UI contract value, not a scientific
// intensity model.
export const IMPACT_RADIUS_KM = 100;

// Bounded exponential backoff for WebSocket reconnects.
export const RECONNECT_BACKOFF = {
  baseMs: 1000,
  maxMs: 15000,
  factor: 2,
} as const;
