import type { MissionContext } from "@/lib/types";

interface SituationContextProps {
  context: MissionContext | null;
}

function Stat({ label, value, valueClass = "text-bone" }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="bg-surface-low p-2 rounded-sm border border-steel-line">
      <span className="text-ash text-[10px] block mb-1 uppercase tracking-wide">{label}</span>
      <span className={`text-lg font-semibold ${valueClass}`}>{value}</span>
    </div>
  );
}

// Right-rail situation context. Renders only real contract data. Hospital and
// road lists are shown as context (no fabricated coordinates/geometry).
export function SituationContext({ context }: SituationContextProps) {
  const eq = context?.earthquake;
  const weather = context?.weather;
  const infra = context?.infrastructure;

  return (
    <div className="flex flex-col min-h-0">
      <section className="p-3 border-b border-steel-line">
        <h3 className="font-display text-sm font-semibold text-ash tracking-wider uppercase mb-3 flex items-center gap-2">
          Quake Data
        </h3>
        {eq ? (
          <div className="grid grid-cols-2 gap-2 font-mono">
            <Stat label="Magnitude" value={eq.magnitude.toFixed(1)} valueClass="text-attention-amber" />
            <Stat label="Depth" value={`${eq.depth_km}km`} />
            <div className="col-span-2 bg-surface-low p-2 rounded-sm border border-steel-line flex justify-between items-center">
              <div>
                <span className="text-ash text-[10px] block mb-1 uppercase tracking-wide">Location</span>
                <span className="text-bone">{eq.place}</span>
              </div>
              <div className="text-right">
                <span className="text-ash text-[10px] block mb-1 uppercase tracking-wide">Tsunami</span>
                <span className={eq.tsunami ? "text-critical-vermilion" : "text-stable-green"}>
                  {eq.tsunami ? "WARNING" : "NONE"}
                </span>
              </div>
            </div>
            <div className="col-span-2 bg-surface-low p-2 rounded-sm border border-steel-line">
              <span className="text-ash text-[10px] block mb-1 uppercase tracking-wide">
                Epicenter (lat, lon)
              </span>
              <span className="text-bone tabular-nums">
                {eq.lat.toFixed(3)}, {eq.lon.toFixed(3)}
              </span>
            </div>
          </div>
        ) : (
          <p className="font-mono text-[12px] text-ash">No quake data yet.</p>
        )}
      </section>

      {weather && (
        <section className="p-3 border-b border-steel-line">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-display text-sm font-semibold text-ash tracking-wider uppercase flex items-center gap-2">
              Meteorological
            </h3>
            <span className="font-mono text-[10px] text-stable-green border border-stable-green/30 px-1 rounded-sm bg-stable-green/10">
              STABLE
            </span>
          </div>
          <div className="space-y-1.5 font-mono text-[13px] text-bone">
            <div className="flex justify-between"><span className="text-ash">TEMP</span><span>{weather.temperature_c}°C</span></div>
            <div className="flex justify-between"><span className="text-ash">HUMIDITY</span><span>{weather.humidity}%</span></div>
            <div className="flex justify-between"><span className="text-ash">WIND</span><span>{weather.wind_speed_ms}m/s</span></div>
            <div className="flex justify-between"><span className="text-ash">VISIBILITY</span><span>{weather.visibility_m}m</span></div>
            <div className="flex justify-between"><span className="text-ash">RAINFALL</span><span>{weather.rain_1h_mm}mm</span></div>
          </div>
        </section>
      )}

      {infra && (
        <section className="p-3 border-b border-steel-line">
          <h3 className="font-display text-sm font-semibold text-ash tracking-wider uppercase mb-3 flex items-center gap-2">
            Infrastructure
          </h3>
          <div className="space-y-2 font-mono text-[13px] text-bone">
            <div className="flex items-center gap-3">
              <div className="w-1 h-4 bg-signal-cyan rounded-sm" aria-hidden />
              <div className="flex-1 flex justify-between"><span className="text-ash">HOSPITALS ACTIVE</span><span>{infra.hospital_count}</span></div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-1 h-4 bg-signal-cyan rounded-sm" aria-hidden />
              <div className="flex-1 flex justify-between"><span className="text-ash">AVAILABLE BEDS</span><span>{infra.total_beds}</span></div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-1 h-4 bg-critical-vermilion rounded-sm" aria-hidden />
              <div className="flex-1 flex justify-between"><span className="text-ash">BUILDINGS</span><span>{infra.building_count}</span></div>
            </div>
          </div>

          {infra.hospitals.length > 0 && (
            <div className="mt-3">
              <h4 className="font-mono text-[10px] text-ash uppercase tracking-wider mb-1">Hospitals</h4>
              <ul className="space-y-1">
                {infra.hospitals.map((h, i) => (
                  <li key={`${h.name}-${i}`} className="flex justify-between font-mono text-[12px] text-bone bg-surface-low border border-steel-line rounded-sm px-2 py-1">
                    <span className="truncate">{h.name}</span>
                    <span className="text-ash shrink-0 ml-2">{h.beds} beds{h.emergency ? " · ER" : ""}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {infra.major_roads.length > 0 && (
            <div className="mt-3">
              <h4 className="font-mono text-[10px] text-ash uppercase tracking-wider mb-1">Roads</h4>
              <ul className="space-y-1">
                {infra.major_roads.map((r, i) => (
                  <li key={`${r.name}-${i}`} className="flex justify-between font-mono text-[12px] text-bone bg-surface-low border border-steel-line rounded-sm px-2 py-1">
                    <span className="truncate">{r.name}</span>
                    <span className="text-ash shrink-0 ml-2 uppercase">{r.type}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
