"use client";

// Geospatial operations map — Mapbox GL JS.
//
// Client-only: the map is initialized once in an effect, sources/layers are
// updated imperatively (never rebuilt) when data changes, and the instance is
// removed on cleanup. Mapbox GL JS is dynamically imported inside the effect so
// the module never touches `window` during SSR.
//
// When NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN is absent, we render the actionable
// MapUnavailable fallback instead of crashing.

import { useEffect, useMemo, useRef, useState } from "react";
import type mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { buildMapData, SEVERITY_COLOR } from "@/lib/map-data";
import { MAPBOX_TOKEN } from "@/lib/config";
import type { LayerVisibility, MissionContext, MissionEvent } from "@/lib/types";
import { MapLegend, MapControls } from "./MapControls";
import { MapUnavailable, SpatialContext } from "./MapUnavailable";

interface OperationsMapProps {
  events: MissionEvent[];
  context: MissionContext | null;
  layers?: LayerVisibility;
}

const SOURCE_EPICENTER = "mc-epicenter";
const SOURCE_RADIUS = "mc-radius";
const SOURCE_EVENTS = "mc-events";
const LAYER_EPICENTER = "mc-epicenter-layer";
const LAYER_RADIUS = "mc-radius-layer";
const LAYER_EVENTS = "mc-events-layer";

const DARK_STYLE = "mapbox://styles/mapbox/dark-v11";

export function OperationsMap({ events, context, layers }: OperationsMapProps) {
  const data = useMemo(() => buildMapData(context, events), [context, events]);
  const layerState = useMemo(
    () => layers ?? { epicenter: true, radius: true, events: true },
    [layers],
  );
  const hasToken = MAPBOX_TOKEN.length > 0;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    hasToken ? "loading" : "error",
  );
  const [errorDetail, setErrorDetail] = useState<string | undefined>(undefined);
  const [mountKey, setMountKey] = useState(0);

  // Initialize the map once (per mount).
  useEffect(() => {
    if (!hasToken) {
      return;
    }
    if (!containerRef.current) return;
    let cancelled = false;

    (async () => {
      const mapbox = (await import("mapbox-gl")).default;
      if (cancelled || !containerRef.current) return;
      mapbox.accessToken = MAPBOX_TOKEN;

      const center: [number, number] = data.epicenter
        ? [data.epicenter.lon, data.epicenter.lat]
        : [0, 20];

      const map = new mapbox.Map({
        container: containerRef.current,
        style: DARK_STYLE,
        center,
        zoom: data.epicenter ? 6.2 : 1,
        attributionControl: false,
        cooperativeGestures: false,
        accessToken: MAPBOX_TOKEN,
      });
      mapRef.current = map;

      map.on("error", (e) => {
        // Ignore tile/network noise; only surface fatal init failures.
        if (e?.error?.message) setErrorDetail(e.error.message);
      });

      map.on("load", () => {
        if (cancelled) return;
        // Stable sources.
        map.addSource(SOURCE_EPICENTER, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addSource(SOURCE_RADIUS, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addSource(SOURCE_EVENTS, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });

        // Affected radius (fill + outline).
        map.addLayer({
          id: LAYER_RADIUS,
          type: "fill",
          source: SOURCE_RADIUS,
          paint: { "fill-color": "#48C7D9", "fill-opacity": 0.06 },
        });
        map.addLayer({
          id: `${LAYER_RADIUS}-outline`,
          type: "line",
          source: SOURCE_RADIUS,
          paint: { "line-color": "#48C7D9", "line-opacity": 0.35, "line-width": 1.5 },
        });

        // Event points.
        map.addLayer({
          id: LAYER_EVENTS,
          type: "circle",
          source: SOURCE_EVENTS,
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 5, 9, 9],
            "circle-color": [
              "match",
              ["get", "severity"],
              "critical", SEVERITY_COLOR.critical,
              "high", SEVERITY_COLOR.high,
              "medium", SEVERITY_COLOR.medium,
              SEVERITY_COLOR.low,
            ],
            "circle-opacity": 0.85,
            "circle-stroke-width": 1.5,
            "circle-stroke-color": "#0E1417",
          },
        });

        // Epicenter marker on top.
        map.addLayer({
          id: LAYER_EPICENTER,
          type: "circle",
          source: SOURCE_EPICENTER,
          paint: {
            "circle-radius": 7,
            "circle-color": "#48C7D9",
            "circle-stroke-width": 2,
            "circle-stroke-color": "#0E1417",
          },
        });

        setStatus("ready");
        // Push initial data now that layers exist.
        pushData(map, data);
      });
    })().catch((err) => {
      if (!cancelled) {
        setStatus("error");
        setErrorDetail(err instanceof Error ? err.message : "Map failed to initialize.");
      }
    });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasToken, mountKey]);

  // Imperatively update source data + layer visibility when data or toggles change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== "ready") return;
    pushData(map, data);
    applyLayerVisibility(map, layerState);
  }, [data, status, layerState]);

  const recenter = () => {
    const map = mapRef.current;
    if (!map || !data.epicenter) return;
    map.easeTo({ center: [data.epicenter.lon, data.epicenter.lat], zoom: 6.2, duration: 600 });
  };
  const zoomIn = () => mapRef.current?.zoomIn();
  const zoomOut = () => mapRef.current?.zoomOut();

  if (!hasToken) {
    return (
      <div className="absolute inset-0 bg-surface-lowest overflow-hidden">
        <MapUnavailable reason="no-token" />
        <SpatialContext context={context} />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-surface-lowest overflow-hidden">
      {status === "error" ? (
        <MapUnavailable
          reason="error"
          detail={errorDetail}
          onRetry={() => {
            mapRef.current?.remove();
            mapRef.current = null;
            setErrorDetail(undefined);
            setStatus("loading");
            setMountKey((k) => k + 1);
          }}
        />
      ) : (
        <>
          <div
            ref={containerRef}
            key={mountKey}
            className="absolute inset-0"
            role="application"
            aria-label="Operational map. Use the legend and spatial data panel for a non-visual summary."
            tabIndex={0}
          />
          {status === "loading" && <MapUnavailable reason="loading" />}
          <MapControls onZoomIn={zoomIn} onZoomOut={zoomOut} onRecenter={recenter} />
          <MapLegend showRadius={!!data.radiusCoords} />
          <SpatialContext context={context} />
        </>
      )}
    </div>
  );
}

function applyLayerVisibility(
  map: mapboxgl.Map,
  layerState: LayerVisibility,
) {
  // Apply layer-visibility toggles. Safe to call before/after the map is ready;
  // it no-ops for layers that don't yet exist.
  for (const [layer, visible] of [
    [LAYER_EPICENTER, layerState.epicenter],
    [LAYER_RADIUS, layerState.radius],
    [LAYER_RADIUS + "-outline", layerState.radius],
    [LAYER_EVENTS, layerState.events],
  ] as const) {
    if (map.getLayer(layer)) {
      if (visible) map.setLayoutProperty(layer, "visibility", "visible");
      else map.setLayoutProperty(layer, "visibility", "none");
    }
  }
}

function pushData(
  map: mapboxgl.Map,
  data: ReturnType<typeof buildMapData>,
) {
  if (!map.getSource(SOURCE_EPICENTER)) return;

  const epicenterFeature =
    data.epicenter != null
      ? {
          type: "Feature" as const,
          properties: { kind: "epicenter" },
          geometry: {
            type: "Point" as const,
            coordinates: [data.epicenter.lon, data.epicenter.lat],
          },
        }
      : null;

  const radiusFeature =
    data.radiusCoords != null
      ? {
          type: "Feature" as const,
          properties: { kind: "radius" },
          geometry: {
            type: "Polygon" as const,
            coordinates: [
              data.radiusCoords.map((p) => [p.lon, p.lat] as [number, number]),
            ],
          },
        }
      : null;

  const eventFeatures = data.eventPoints.map((p) => ({
    type: "Feature" as const,
    properties: { severity: p.severity, title: p.title },
    geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] as [number, number] },
  }));

  const src = (id: string) => map.getSource(id) as mapboxgl.GeoJSONSource | undefined;
  src(SOURCE_EPICENTER)?.setData({
    type: "FeatureCollection",
    features: epicenterFeature ? [epicenterFeature] : [],
  });
  src(SOURCE_RADIUS)?.setData({
    type: "FeatureCollection",
    features: radiusFeature ? [radiusFeature] : [],
  });
  src(SOURCE_EVENTS)?.setData({ type: "FeatureCollection", features: eventFeatures });
}
