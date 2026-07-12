import type { ConnectionStatus } from "@/lib/types";

interface ConnectionBannerProps {
  connection: ConnectionStatus;
  message: string | null;
}

// Non-destructive banner: surfaces connection faults/errors without clearing
// the dashboard. Hidden when connected or merely connecting.
export function ConnectionBanner({ connection, message }: ConnectionBannerProps) {
  if (connection === "connected" || connection === "connecting") return null;
  if (connection === "error" && !message) return null;

  const isError = connection === "error" || connection === "disconnected";
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center gap-2 px-6 py-1.5 text-[12px] font-mono border-b border-steel-line ${
        isError
          ? "bg-critical-vermilion/10 text-critical-vermilion border-critical-vermilion/30"
          : "bg-attention-amber/10 text-attention-amber border-attention-amber/30"
      }`}
    >
      <span aria-hidden>⚠</span>
      <span>
        {message ?? (connection === "reconnecting" ? "Reconnecting…" : "Connection fault")}
      </span>
    </div>
  );
}
