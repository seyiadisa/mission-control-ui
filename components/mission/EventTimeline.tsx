import type { EventSeverity, MissionEvent } from "@/lib/types";

const SEVERITY_STYLES: Record<EventSeverity, { bar: string; label: string; text: string }> = {
  low: { bar: "bg-ash", label: "LOW", text: "text-ash" },
  medium: { bar: "bg-signal-cyan", label: "MEDIUM", text: "text-signal-cyan" },
  high: { bar: "bg-attention-amber", label: "HIGH", text: "text-attention-amber" },
  critical: { bar: "bg-critical-vermilion", label: "CRITICAL", text: "text-critical-vermilion" },
};

interface EventTimelineProps {
  events: MissionEvent[];
  latestTimestamp: string | null;
}

export function EventTimeline({ events, latestTimestamp }: EventTimelineProps) {
  return (
    <section
      aria-label="Operational timeline"
      className="flex flex-col h-full bg-carbon border-r border-steel-line min-h-0"
    >
      <div className="p-3 border-b border-steel-line flex items-center justify-between shrink-0">
        <h2 className="font-display text-sm font-semibold text-bone tracking-wider uppercase">
          Operational Timeline
        </h2>
        <span className="font-mono text-[10px] text-stable-green flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-stable-green" aria-hidden />
          SYNC OK
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-1 min-h-0">
        {events.length === 0 ? (
          <p className="font-mono text-[12px] text-ash p-2">Awaiting first event…</p>
        ) : (
          events.map((event) => {
            const s = SEVERITY_STYLES[event.severity];
            const isNew = event.timestamp === latestTimestamp;
            return (
              <article
                key={`${event.timestamp}:${event.event_type}:${event.title}`}
                className={`flex gap-3 rounded-sm border p-2 ${
                  isNew
                    ? "bg-signal-cyan/5 border-signal-cyan/20"
                    : "border-transparent"
                }`}
              >
                <div className="flex flex-col items-center shrink-0 w-10">
                  <span className="font-mono text-[11px] text-ash tabular-nums">
                    {event.timestamp}
                  </span>
                  <div className="w-px flex-1 bg-steel-line mt-1" aria-hidden />
                </div>
                <div className="flex-1 pb-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`w-1 h-3 rounded-sm ${s.bar}`} aria-hidden />
                    <span className={`font-mono text-[10px] tracking-wider ${s.text}`}>
                      {s.label}
                    </span>
                  </div>
                  <p className="font-sans text-[14px] text-bone mb-1 leading-snug">
                    {event.title}
                  </p>
                  <p className="font-sans text-[12px] text-ash leading-snug mb-1">
                    {event.description}
                  </p>
                  <span className="font-mono text-[10px] text-ash border border-steel-line px-1.5 py-0.5 rounded-sm inline-block bg-surface-low">
                    AFFECTS: {event.affected_agents.join(", ") || "—"}
                  </span>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
