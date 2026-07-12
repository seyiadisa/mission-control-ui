import type { ConnectionStatus, OverallRisk, RuntimeStatus } from "@/lib/types";

interface MissionHeaderProps {
  scenarioName: string;
  connection: ConnectionStatus;
  runtime: RuntimeStatus;
  risk: OverallRisk | null;
  planVersion: number | null;
  eventCount: number;
  clock: string;
  onOverview: () => void;
  onRestart: () => void;
  restarting: boolean;
}

const RISK_STYLES: Record<OverallRisk, string> = {
  LOW: "text-stable-green border-stable-green/30 bg-stable-green/10",
  MEDIUM: "text-signal-cyan border-signal-cyan/30 bg-signal-cyan/10",
  HIGH: "text-attention-amber border-attention-amber/30 bg-attention-amber/10",
  CRITICAL: "text-critical-vermilion border-critical-vermilion/40 bg-critical-vermilion/10",
};

const CONNECTION_LABEL: Record<ConnectionStatus, string> = {
  connecting: "CONNECTING",
  connected: "CONNECTED",
  reconnecting: "RECONNECTING",
  disconnected: "OFFLINE",
  error: "FAULT",
};

const RUNTIME_LABEL: Record<RuntimeStatus, string> = {
  idle: "STANDBY",
  active: "ACTIVE",
  stabilized: "STABILIZED",
  error: "FAULT",
};

export function MissionHeader({
  scenarioName,
  connection,
  runtime,
  risk,
  planVersion,
  eventCount,
  clock,
  onOverview,
  onRestart,
  restarting,
}: MissionHeaderProps) {
  return (
    <header className="flex justify-between items-center h-12 px-6 w-full bg-carbon border-b border-steel-line shrink-0 z-40">
      <div className="flex items-center gap-4 min-w-0">
        <span className="font-display text-lg font-semibold text-bone tracking-tight flex items-center gap-2 whitespace-nowrap">
          <span className="text-signal-cyan" aria-hidden>
            ◉
          </span>
          QUAKE OPS
        </span>
        <div className="h-4 w-px bg-steel-line" aria-hidden />
        <span className="font-display text-sm font-semibold text-ash tracking-widest uppercase whitespace-nowrap">
          GEOSPATIAL OPERATIONS
        </span>
        <span
          className={`font-mono text-[10px] tracking-wider px-2 py-0.5 border rounded-sm ${
            connection === "connected"
              ? "text-signal-cyan border-signal-cyan/30 bg-signal-cyan/10"
              : connection === "error" || connection === "disconnected"
                ? "text-critical-vermilion border-critical-vermilion/40 bg-critical-vermilion/10"
                : "text-attention-amber border-attention-amber/30 bg-attention-amber/10"
          }`}
        >
          {CONNECTION_LABEL[connection]}
        </span>
        <span className="font-mono text-[10px] tracking-wider px-2 py-0.5 border border-steel-line rounded-sm text-ash">
          {RUNTIME_LABEL[runtime]}
        </span>
      </div>

      <div className="flex items-center gap-6">
        <div className="hidden sm:flex items-center gap-4 font-mono text-[11px] text-ash">
          <span className="truncate max-w-[16rem]" title={scenarioName}>
            SCENARIO: {scenarioName}
          </span>
          {planVersion != null && <span>PLAN v{planVersion}</span>}
          <span>
            EVENT {Math.min(eventCount, 99)}/{eventCount}
          </span>
          <span className="text-bone tabular-nums">{clock}</span>
        </div>
        {risk && (
          <span
            className={`font-mono text-[11px] tracking-wider px-2 py-1 border rounded-sm ${RISK_STYLES[risk]}`}
          >
            {risk}
          </span>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOverview}
            className="px-3 py-1 border border-steel-line rounded-sm hover:bg-surface-low hover:text-bone transition-colors font-display text-sm tracking-wide text-ash"
          >
            OVERVIEW
          </button>
          <button
            type="button"
            onClick={onRestart}
            disabled={restarting}
            className="px-3 py-1 border border-critical-vermilion/50 rounded-sm bg-critical-vermilion/10 text-critical-vermilion hover:bg-critical-vermilion/20 transition-colors font-display text-sm tracking-wide disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {restarting ? "RESTARTING…" : "RESTART MISSION"}
          </button>
        </div>
      </div>
    </header>
  );
}
