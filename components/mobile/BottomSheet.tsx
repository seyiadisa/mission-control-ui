"use client";

// Accessible bottom sheet used on mobile for full plan / layers / restart.
// Traps focus, closes on Escape, restores focus to the trigger on close, and
// renders a solid (non-blurred) scrim. While open, the rest of the document is
// made `inert` so background content is not interactable or reachable by AT.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";

interface BottomSheetProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function BottomSheet({ open, title, description, onClose, children }: BottomSheetProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const [portalTarget] = useState<HTMLElement | null>(() =>
    typeof document !== "undefined" ? document.body : null,
  );

  useEffect(() => {
    if (!open) return;
    lastFocused.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusable = panel?.querySelectorAll<HTMLElement>(FOCUSABLE);
    (focusable && focusable.length ? focusable[0] : panel)?.focus();

    // Make the rest of the document inert while the sheet is open.
    const inertTargets = Array.from(document.body.children).filter(
      (el) => el !== panel?.parentElement,
    ) as HTMLElement[];
    for (const el of inertTargets) el.inert = true;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      for (const el of inertTargets) el.inert = false;
      lastFocused.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open || !portalTarget) return null;

  const titleId = "sheet-title";
  const descId = "sheet-desc";

  return createPortal(
    <div className="fixed inset-0 z-[60] lg:hidden" role="presentation">
      <div
        className="absolute inset-0 bg-command-black/70"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto bg-carbon border-t border-steel-line rounded-t-lg p-4 outline-none"
      >
        <div className="flex items-center justify-between mb-3">
          <h2
            id={titleId}
            className="font-display text-sm font-semibold text-bone tracking-wider uppercase"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-ash hover:text-bone px-2 py-1 font-mono text-sm"
          >
            ✕
          </button>
        </div>
        {description && (
          <p id={descId} className="font-sans text-[13px] text-ash mb-3">
            {description}
          </p>
        )}
        {children}
      </div>
    </div>,
    portalTarget,
  );
}
