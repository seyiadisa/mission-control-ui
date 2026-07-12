// Map data conversion tests: validate coordinate handling, radius polygon,
// and the strict "never invent" rule (no hospital/road geometry from payloads
// that lack coordinates).

import { describe, expect, it } from "bun:test";
import {
  buildMapData,
  impactRadiusPolygon,
  isValidCoord,
} from "@/lib/map-data";
import type { MissionContext, MissionEvent } from "@/lib/types";

describe("isValidCoord", () => {
  it("accepts finite numbers", () => {
    expect(isValidCoord(10.5)).toBe(true);
    expect(isValidCoord(-68.8)).toBe(true);
  });
  it("rejects non-numbers and NaN/Infinity", () => {
    expect(isValidCoord("10" as unknown)).toBe(false);
    expect(isValidCoord(NaN)).toBe(false);
    expect(isValidCoord(Infinity)).toBe(false);
    expect(isValidCoord(undefined)).toBe(false);
  });
});

describe("impactRadiusPolygon", () => {
  it("returns a closed ring of the requested steps", () => {
    const ring = impactRadiusPolygon({ lat: 10, lon: -68 }, 100, 8);
    expect(ring).toHaveLength(9); // steps + 1 closing point
    // All points are finite.
    for (const p of ring) {
      expect(Number.isFinite(p.lat)).toBe(true);
      expect(Number.isFinite(p.lon)).toBe(true);
    }
  });
});

describe("buildMapData", () => {
  const baseEvent: MissionEvent = {
    timestamp: "06:32",
    event_type: "earthquake_detected",
    severity: "critical",
    title: "Quake",
    description: "desc",
    affected_agents: ["Overwatch"],
  };

  it("has no epicenter when context lacks coordinates", () => {
    const ctx: MissionContext = {
      earthquake: {
        magnitude: 7.5,
        depth_km: 10,
        lat: NaN,
        lon: -68.8,
        place: "X",
        tsunami: false,
        source: "USGS",
        usgs_id: "abc",
      },
    };
    const data = buildMapData(ctx, []);
    expect(data.hasEpicenter).toBe(false);
    expect(data.epicenter).toBeNull();
    expect(data.radiusCoords).toBeNull();
  });

  it("builds epicenter + radius from valid quake coordinates", () => {
    const ctx: MissionContext = {
      earthquake: {
        magnitude: 7.5,
        depth_km: 10,
        lat: 10.5,
        lon: -68.8,
        place: "X",
        tsunami: false,
        source: "USGS",
        usgs_id: "abc",
      },
    };
    const data = buildMapData(ctx, []);
    expect(data.hasEpicenter).toBe(true);
    expect(data.epicenter).toEqual({ lat: 10.5, lon: -68.8 });
    expect(data.radiusCoords).not.toBeNull();
  });

  it("includes only event points with finite lat/lon", () => {
    const ctx: MissionContext = {
      earthquake: {
        magnitude: 7.5,
        depth_km: 10,
        lat: 10.5,
        lon: -68.8,
        place: "X",
        tsunami: false,
        source: "USGS",
        usgs_id: "abc",
      },
    };
    const events: MissionEvent[] = [
      { ...baseEvent, metadata: { lat: 10.6, lon: -68.9 } },
      { ...baseEvent, metadata: { lat: "bad" as unknown as number, lon: -68.9 } },
      { ...baseEvent }, // no metadata
    ];
    const data = buildMapData(ctx, events);
    expect(data.eventPoints).toHaveLength(1);
    expect(data.eventPoints[0].lat).toBe(10.6);
  });

  it("does not map hospitals/roads lacking coordinates (no fabrication)", () => {
    const ctx: MissionContext = {
      infrastructure: {
        hospital_count: 4,
        total_beds: 1200,
        building_count: 8500,
        major_roads: [{ name: "Autopista", type: "motorway" }], // no coordinates
        hospitals: [{ name: "Central", beds: 400, emergency: true }], // no coords
      },
    };
    const data = buildMapData(ctx, []);
    expect(data.hospitalsMapped).toBe(0);
    expect(data.roadsMapped).toBe(0);
  });
});
