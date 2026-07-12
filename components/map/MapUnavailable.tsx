import type { EarthquakeContext, MissionContext } from "@/lib/types";
import { isValidCoord } from "@/lib/map-data";

interface MapUnavailableProps {
  reason: "no-token" | "error" | "loading";
  detail?: string;
  onRetry?: () => void;
}

// Actionable fallback shown when Mapbox cannot render: token missing, init
// error, or still loading. Always pairs with contextual spatial data so the
// map alone is never the only source of information.
export function MapUnavailable({ reason, detail, onRetry }: MapUnavailableProps) {
  const title =
    reason === "no-token"
      ? "Map unavailable"
      : reason === "loading"
        ? "Initializing map…"
        : "Map error";
  const body =
    reason === "no-token"
      ? "Set NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN to enable the geospatial view. Spatial context is shown below."
      : reason === "loading"
        ? "Loading tiles…"
        : detail ?? "The map failed to initialize. Spatial context is shown below.";

  return (
    <div
      role="img"
      aria-label={`${title}. ${body}`}
      className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface-lowest text-center p-6"
    >
      <span className="font-display text-lg text-ash tracking-wider uppercase">{title}</span>
      <p className="font-mono text-[12px] text-ash max-w-md">{body}</p>
      {reason === "error" && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1 border border-steel-line rounded-sm text-ash hover:text-bone hover:bg-surface-low transition-colors font-mono text-[12px]"
        >
          RETRY
        </button>
      )}
    </div>
  );
}

// Contextual, non-map spatial summary shown alongside/instead of the canvas.
export function SpatialContext({
  context,
}: {
  context: MissionContext | null;
}) {
  const eq = context?.earthquake as EarthquakeContext | undefined;
  const hasEpicenter = !!eq && isValidCoord(eq.lat) && isValidCoord(eq.lon);
  if (!hasEpicenter) return null;
  return (
    <dl className="absolute bottom-3 left-3 z-20 bg-carbon/90 border border-steel-line rounded-sm p-2 backdrop-blur-sm font-mono text-[11px] text-bone max-w-[14rem]">
      <div className="flex justify-between gap-3">
        <dt className="text-ash">EPICENTER</dt>
        <dd className="tabular-nums">{eq!.lat.toFixed(3)}, {eq!.lon.toFixed(3)}</dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-ash">MAG</dt>
        <dd className="text-attention-amber">{eq!.magnitude.toFixed(1)}</dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-ash">IMPACT</dt>
        <dd>~100 km</dd>
      </div>
    </dl>
  );
}
