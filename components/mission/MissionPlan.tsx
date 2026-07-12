import type { MissionPlan as Plan } from "@/lib/types";
import { planActionEmphasis } from "@/lib/mission-reducer";

interface MissionPlanPanelProps {
  plan: Plan | null;
  prevPlan: Plan | null;
}

const RISK_TEXT: Record<string, string> = {
  LOW: "text-stable-green",
  MEDIUM: "text-signal-cyan",
  HIGH: "text-attention-amber",
  CRITICAL: "text-critical-vermilion",
};

// Commander plan summary (docked, lower edge of the map on desktop). Shows the
// latest plan actions, risk, confidence, and reasoning. Changed actions get a
// transient emphasis sweep.
export function MissionPlanPanel({ plan, prevPlan }: MissionPlanPanelProps) {
  const emphasis = planActionEmphasis(plan, prevPlan);

  return (
    <div className="bg-graphite border-t border-signal-cyan/30 relative flex flex-col min-h-0">
      <div
        className="absolute top-0 left-0 w-full h-px bg-signal-cyan"
        style={{ boxShadow: "0 0 8px #48C7D9" }}
        aria-hidden
      />
      <div className="p-3 border-b border-steel-line flex justify-between items-center bg-carbon/50 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h3 className="font-display text-sm font-semibold text-bone tracking-wide uppercase truncate">
            OVERWATCH COMMAND / PLAN v{plan?.version ?? "—"}
          </h3>
          <div className="h-4 w-px bg-steel-line" aria-hidden />
          <span
            className={`font-mono text-[11px] px-2 py-0.5 rounded-sm border ${
              plan
                ? `border-current/20 ${RISK_TEXT[plan.overall_risk]} bg-current/5`
                : "border-steel-line text-ash"
            }`}
          >
            RISK: {plan?.overall_risk ?? "—"}
          </span>
          <span className="font-mono text-[11px] text-signal-cyan">
            CONF: {plan ? `${Math.round(plan.confidence * 100)}%` : "—"}
          </span>
        </div>
      </div>

      <div className="flex-1 flex flex-col sm:flex-row gap-4 p-4 overflow-hidden min-h-0">
        <div className="flex-1 flex flex-col min-h-0">
          <h4 className="font-mono text-[10px] text-ash mb-2 border-b border-steel-line pb-1 uppercase tracking-wider">
            Priority Actions
          </h4>
          {!plan ? (
            <p className="font-mono text-[12px] text-ash">Awaiting first assessment…</p>
          ) : (
            <ol className="space-y-2 font-sans text-[14px] text-bone flex-1 overflow-y-auto pr-2 min-h-0">
              {plan.actions.map((action, i) => (
                <li key={`${i}-${action}`} className="flex gap-3 items-start group">
                  <span className="font-mono text-[13px] text-signal-cyan mt-0.5 tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div
                    className={`flex-1 bg-surface-high border border-steel-line rounded-sm p-2 group-hover:border-signal-cyan/50 transition-colors ${
                      emphasis[i] === "changed" ? "mc-changed" : ""
                    }`}
                  >
                    {action}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="w-full sm:w-1/3 flex flex-col bg-surface-low border border-steel-line rounded-sm p-3 overflow-hidden shrink-0">
          <h4 className="font-mono text-[10px] text-ash mb-2 flex items-center gap-1 uppercase tracking-wider">
            Rationale
          </h4>
          <p className="font-sans text-[14px] text-bone leading-relaxed overflow-y-auto min-h-0">
            {plan?.reasoning ?? "—"}
          </p>
        </div>
      </div>
    </div>
  );
}
