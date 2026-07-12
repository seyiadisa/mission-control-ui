"use client";

import { useEffect, useState } from "react";

// Ticking mission clock (24h VET-style readout). Client-only to avoid hydration
// mismatch; starts after mount.
export function useClock(): string {
  const [now, setNow] = useState<string>("--:--");
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      setNow(`${hh}:${mm}`);
    };
    tick();
    const id = setInterval(tick, 1000 * 30);
    return () => clearInterval(id);
  }, []);
  return now;
}
