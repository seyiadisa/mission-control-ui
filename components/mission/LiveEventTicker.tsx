import type { FeedItem } from "@/lib/types";

interface LiveEventTickerProps {
  latest: FeedItem | null;
  connection: "connected" | "connecting" | "reconnecting" | "disconnected" | "error";
}

const KIND_LABEL: Record<FeedItem["kind"], string> = {
  event: "INCOMING",
  response: "AGENT",
  plan: "PLAN",
  system: "SYS",
};

// Full-width live ticker. Uses a marquee only for motion users; reduced-motion
// users get a static, readable line (see globals.css).
export function LiveEventTicker({ latest, connection }: LiveEventTickerProps) {
  const live = connection === "connected";
  return (
    <footer
      aria-label="Live event feed"
      className="h-8 bg-command-black border-t border-steel-line flex items-center overflow-hidden relative shrink-0 z-50"
    >
      <div className="flex items-center h-full px-4 font-mono text-[11px] text-stable-green border-r border-steel-line mr-4 shrink-0 bg-command-black relative z-10 gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-stable-green" aria-hidden />
        STREAM: {live ? "ACTIVE" : "PAUSED"}
      </div>
      <div className="flex-1 overflow-hidden relative h-full flex items-center" aria-live="polite">
        {latest ? (
          <span className="mc-ticker-move text-signal-cyan font-medium tracking-wide">
            [{KIND_LABEL[latest.kind]}] {latest.timestamp} / {latest.label}
          </span>
        ) : (
          <span className="px-4 font-mono text-[11px] text-ash">
            Awaiting telemetry…
          </span>
        )}
      </div>
      <div className="shrink-0 text-ash pl-4 border-l border-steel-line ml-4 bg-command-black relative z-10 font-mono text-[11px]">
        QUAKE OPS
      </div>
    </footer>
  );
}
