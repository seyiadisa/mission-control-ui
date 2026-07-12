// Small pure UI helpers extracted for testability. No React, no I/O.

import type { LayerVisibility } from "./types";

export const DEFAULT_LAYERS: LayerVisibility = {
  epicenter: true,
  radius: true,
  events: true,
};

// Header progress string. Received count is the numerator; the scenario total
// is the denominator. When the total is unknown we show an em dash rather than
// implying completion. The received count is clamped to 999 only so the label
// cannot overflow; the real number is preserved in state.
export function formatEventProgress(received: number, total: number | null | undefined): string {
  const shown = Math.min(Math.max(received, 0), 999);
  return `EVENT ${shown}/${total == null ? "—" : total}`;
}

// Next tab index for a roving-tabindex ARIA tablist given an arrow/Home/End key.
// Wraps around for Arrow Left/Right; Home/End jump to the extremes. Returns the
// current index when the key is not a tab-navigation key.
export function nextTabIndex(
  key: string,
  current: number,
  count: number,
): number {
  if (count <= 0) return 0;
  switch (key) {
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowLeft":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return current;
  }
}

// Toggle a single map layer flag immutably.
export function toggleLayer(
  layers: LayerVisibility,
  key: keyof LayerVisibility,
): LayerVisibility {
  return { ...layers, [key]: !layers[key] };
}
