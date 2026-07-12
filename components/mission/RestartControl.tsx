"use client";

// Restart control with a two-step confirmation. Restart is destructive to the
// current simulation state, so the action is disabled while pending and shows
// explicit success/failure feedback. Requires an extra confirm click before
// the POST is issued. Feedback timers are cleared on unmount to avoid leakage.

import { useEffect, useRef, useState } from "react";

interface RestartControlProps {
  onRestart: () => Promise<boolean>;
  restarting: boolean;
}

export function RestartControl({ onRestart, restarting }: RestartControlProps) {
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<"ok" | "fail" | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFeedbackTimer = () => {
    if (feedbackTimer.current) {
      clearTimeout(feedbackTimer.current);
      feedbackTimer.current = null;
    }
  };

  useEffect(() => () => clearFeedbackTimer(), []);

  const begin = () => setConfirming(true);
  const cancel = () => {
    setConfirming(false);
    setFeedback(null);
  };
  const commit = async () => {
    setConfirming(false);
    const ok = await onRestart();
    clearFeedbackTimer();
    setFeedback(ok ? "ok" : "fail");
    feedbackTimer.current = setTimeout(
      () => setFeedback(null),
      ok ? 4000 : 6000,
    );
  };

  if (confirming) {
    return (
      <div
        role="alertdialog"
        aria-label="Confirm mission restart"
        className="flex items-center gap-2 bg-critical-vermilion/10 border border-critical-vermilion/40 rounded-sm px-2 py-1"
      >
        <span className="font-mono text-[11px] text-critical-vermilion">RESTART SIMULATION?</span>
        <button
          type="button"
          onClick={commit}
          disabled={restarting}
          className="font-display text-[12px] px-2 py-0.5 bg-critical-vermilion text-command-black rounded-sm hover:opacity-90 disabled:opacity-50"
        >
          {restarting ? "…" : "CONFIRM"}
        </button>
        <button
          type="button"
          onClick={cancel}
          className="font-display text-[12px] px-2 py-0.5 border border-steel-line text-ash rounded-sm hover:text-bone"
        >
          CANCEL
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={begin}
        disabled={restarting}
        className="px-3 py-1 border border-critical-vermilion/50 rounded-sm bg-critical-vermilion/10 text-critical-vermilion hover:bg-critical-vermilion/20 transition-colors font-display text-sm tracking-wide disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {restarting ? "RESTARTING…" : "RESTART MISSION"}
      </button>
      {feedback === "ok" && (
        <span
          className="font-mono text-[10px] text-stable-green"
          role="status"
          aria-live="polite"
        >
          RESTARTED
        </span>
      )}
      {feedback === "fail" && (
        <span
          className="font-mono text-[10px] text-critical-vermilion"
          role="status"
          aria-live="polite"
        >
          RESTART FAILED
        </span>
      )}
    </div>
  );
}
