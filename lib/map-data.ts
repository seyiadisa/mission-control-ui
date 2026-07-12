// Convert supported contract data into validated GeoJSON for the map.
// Strictly: never invent coordinates. Only use lat/lon that are finite and
// present in the real payload. The 100km radius is a documented UI contract
// value, not a scientific intensity model.

import { IMPACT_RADIUS_KM } from "./config";
import type {
  EventSeverity,
  MissionContext,
  MissionEvent,
} from "./types";

export interface GeoPoint {
  lon: number;
  lat: number;
}

export function isValidCoord(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export interface EventPoint {
  id: string;
  lon: number;
  lat: number;
  title: string;
  severity: EventSeverity;
  timestamp: string;
}

// Approximate degrees of latitude per km (1 degree ≈ 111 km). The radius is
// derived for display only.
export const KM_PER_DEGREE_LAT = 111;

// Build a circle polygon (in WGS84 degrees) around a center for the impact area.
export function impactRadiusPolygon(
  center: GeoPoint,
  radiusKm: number = IMPACT_RADIUS_KM,
  steps = 64,
): GeoPoint[] {
  const latRad = (center.lat * Math.PI) / 180;
  const dLat = radiusKm / KM_PER_DEGREE_LAT;
  const dLon = radiusKm / (KM_PER_DEGREE_LAT * Math.cos(latRad));
  const coords: GeoPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI;
    coords.push({
      lat: center.lat + dLat * Math.sin(theta),
      lon: center.lon + dLon * Math.cos(theta),
    });
  }
  return coords;
}

export interface MapData {
  hasEpicenter: boolean;
  epicenter: GeoPoint | null;
  radiusCoords: GeoPoint[] | null;
  eventPoints: EventPoint[];
  // Hospitals/roads are NOT mapped unless the real payload provides geometry.
  hospitalsMapped: number;
  roadsMapped: number;
}

export function buildMapData(
  context: MissionContext | null,
  events: MissionEvent[],
): MapData {
  const eq = context?.earthquake;
  const hasEpicenter =
    !!eq && isValidCoord(eq.lat) && isValidCoord(eq.lon);
  const epicenter = hasEpicenter ? { lat: eq!.lat, lon: eq!.lon } : null;
  const radiusCoords = epicenter ? impactRadiusPolygon(epicenter) : null;

  const eventPoints: EventPoint[] = [];
  for (const ev of events) {
    const lat = ev.metadata?.lat;
    const lon = ev.metadata?.lon;
    if (isValidCoord(lat) && isValidCoord(lon)) {
      eventPoints.push({
        id: `${ev.timestamp}:${ev.event_type}`,
        lat: lat as number,
        lon: lon as number,
        title: ev.title,
        severity: ev.severity,
        timestamp: ev.timestamp,
      });
    }
  }

  // Count any hospitals/roads that carry real coordinates; current backend
  // payloads do not include them, so these stay 0 (rendered in lists instead).
  const hospitalsMapped = (context?.infrastructure?.hospitals ?? []).filter(
    (h) => isValidCoord(h.lat) && isValidCoord(h.lon),
  ).length;
  const roadsMapped = (context?.infrastructure?.major_roads ?? []).filter(
    (r) => Array.isArray(r.coordinates) && r.coordinates.length > 0,
  ).length;

  return {
    hasEpicenter,
    epicenter,
    radiusCoords,
    eventPoints,
    hospitalsMapped,
    roadsMapped,
  };
}

export const SEVERITY_COLOR: Record<EventSeverity, string> = {
  low: "#8E9BA0",
  medium: "#48C7D9",
  high: "#F4B942",
  critical: "#EF5B45",
};
