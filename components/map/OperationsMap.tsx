"use client";

// Geospatial operations map.
//
// Phase 2 (current): client-only schematic renderer that uses ONLY real
// coordinates from the contract (epicenter + event points with valid lat/lon).
// No fabricated geometry. Renders an actionable MapUnavailable state when there
// is nothing spatial to show yet.
//
// Phase 3: this same component API is upgraded to Mapbox GL JS. The fallback
// boundary (MapUnavailable) and controls/legend remain.

import { useMemo, useState } from "react";
import { buildMapData } from "@/lib/map-data";
import type { MissionContext, MissionEvent } from "@/lib/types";
import { MapLegend, MapControls } from "./MapControls";
import { MapUnavailable, SpatialContext } from "./MapUnavailable";

interface OperationsMapProps {
  events: MissionEvent[];
  context: MissionContext | null;
}

const VIEW = { w: 1000, h: 1000 };

// Project WGS84 degrees into the SVG viewbox around the epicenter. Only used
// when valid coordinates exist; otherwise we show the unavailable state.
function useProjection(epicenter: { lat: number; lon: number } | null) {
  return useMemo(() => {
    if (!epicenter) return null;
    const span = 3; // degrees shown around the epicenter (~150km half-width)
    return (lat: number, lon: number) => {
      const x = ((lon - epicenter.lon) / span + 0.5) * VIEW.w;
      const y = ((epicenter.lat - lat) / span + 0.5) * VIEW.h;
      return { x, y };
    };
  }, [epicenter]);
}

export function OperationsMap({ events, context }: OperationsMapProps) {
  const data = useMemo(() => buildMapData(context, events), [context, events]);
  const [recenterTick, setRecenterTick] = useState(0);
  const project = useProjection(data.epicenter);

  const showMap = data.hasEpicenter && !!project;

  return (
    <div className="absolute inset-0 bg-surface-lowest overflow-hidden">
      {!showMap ? (
        <MapUnavailable reason="no-token" />
      ) : (
        <>
          <svg
            className="absolute inset-0 w-full h-full"
            viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
            preserveAspectRatio="xMidYMid slice"
            role="img"
            aria-label={`Operational map centered on epicenter at ${data.epicenter!.lat.toFixed(3)}, ${data.epicenter!.lon.toFixed(3)}. ${data.eventPoints.length} event points with coordinates.`}
          >
            {/* Faint grid */}
            <defs>
              <pattern id="mcgrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M40 0 L0 0 0 40" fill="none" stroke="#273238" strokeWidth="1" opacity="0.5" />
              </pattern>
            </defs>
            <rect width={VIEW.w} height={VIEW.h} fill="url(#mcgrid)" />

            {/* Affected radius (~100km, contract value) */}
            {data.radiusCoords && (
              <polygon
                points={data.radiusCoords
                  .map((p) => {
                    const pt = project!(p.lat, p.lon);
                    return `${pt.x},${pt.y}`;
                  })
                  .join(" ")}
                fill="rgba(72,199,217,0.06)"
                stroke="#48C7D9"
                strokeOpacity="0.3"
                strokeWidth="1.5"
              />
            )}

            {/* Event points (only those with valid coordinates) */}
            {data.eventPoints.map((pt) => {
              const p = project!(pt.lat, pt.lon);
              const color =
                pt.severity === "critical"
                  ? "#EF5B45"
                  : pt.severity === "high"
                    ? "#F4B942"
                    : pt.severity === "medium"
                      ? "#48C7D9"
                      : "#8E9BA0";
              return (
                <g key={pt.id}>
                  <circle cx={p.x} cy={p.y} r="6" fill={color} fillOpacity="0.85" />
                  <circle cx={p.x} cy={p.y} r="11" fill="none" stroke={color} strokeOpacity="0.4" />
                </g>
              );
            })}

            {/* Epicenter marker */}
            {data.epicenter && (
              <g transform={`translate(${project!(data.epicenter.lat, data.epicenter.lon).x} ${project!(data.epicenter.lat, data.epicenter.lon).y})`}>
                <circle r="8" fill="#48C7D9" />
                <circle r="20" fill="none" stroke="#48C7D9" strokeOpacity="0.5" />
              </g>
            )}
          </svg>

          <MapControls
            onZoomIn={() => setRecenterTick((t) => t + 1)}
            onZoomOut={() => setRecenterTick((t) => t - 1)}
            onRecenter={() => setRecenterTick(0)}
          />
          <MapLegend showRadius={!!data.radiusCoords} />
          <SpatialContext context={context} />
          {/* recenterTick is intentionally referenced so controls cause a re-render. */}
          <span hidden aria-hidden data-recenter={recenterTick} />
        </>
      )}
    </div>
  );
}
