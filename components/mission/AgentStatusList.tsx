import type { AgentView } from "@/lib/types";

interface AgentStatusListProps {
  agents: AgentView[];
}

const LIFECYCLE_STYLES: Record<AgentView["lifecycle"], { dot: string; label: string; text: string }> = {
  idle: { dot: "bg-ash", label: "IDLE", text: "text-ash" },
  thinking: { dot: "bg-attention-amber mc-thinking", label: "THINKING", text: "text-attention-amber" },
  ready: { dot: "bg-stable-green", label: "READY", text: "text-stable-green" },
};

// Right-rail field-unit status. Reads from the live agent views.
export function AgentStatusList({ agents }: AgentStatusListProps) {
  const ordered = [...agents].sort((a, b) => a.callsign.localeCompare(b.callsign));
  return (
    <section aria-label="Field units" className="flex flex-col min-h-0">
      <h3 className="font-display text-sm font-semibold text-ash tracking-wider uppercase p-3 border-b border-steel-line flex items-center gap-2">
        FIELD UNITS
      </h3>
      <div className="p-3 space-y-2">
        {ordered.length === 0 ? (
          <p className="font-mono text-[12px] text-ash">No units online.</p>
        ) : (
          ordered.map((agent) => {
            const s = LIFECYCLE_STYLES[agent.lifecycle];
            return (
              <div
                key={agent.callsign}
                className="bg-surface-high border border-steel-line rounded-sm p-2 flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${s.dot}`} aria-hidden />
                  <span className="font-display text-[13px] text-bone">{agent.callsign}</span>
                  <span className="font-mono text-[9px] text-ash bg-surface-lowest px-1 rounded-sm">
                    {agent.name}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-mono text-[11px] ${s.text}`}>{s.label}</span>
                  <span className="font-mono text-[11px] text-ash w-10 text-right tabular-nums">
                    {agent.confidence != null ? `${Math.round(agent.confidence * 100)}%` : "--%"}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
