"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { STAT_HELP, type StatHelpKey } from "@/lib/statHelp";

const VIEW_PAD = 12;

function placeTooltip(button: HTMLElement, tip: HTMLElement): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxW = Math.max(0, vw - 24);
  tip.style.maxWidth = `${maxW}px`;
  const btn = button.getBoundingClientRect();
  const tipW = Math.min(tip.offsetWidth, maxW);
  const tipH = tip.offsetHeight;
  let left = btn.left + btn.width / 2 - tipW / 2;
  left = Math.max(VIEW_PAD, Math.min(left, vw - VIEW_PAD - tipW));
  let top = btn.bottom + 4;
  if (top + tipH > vh - VIEW_PAD) {
    const above = btn.top - 4 - tipH;
    top = above >= VIEW_PAD ? above : Math.max(VIEW_PAD, vh - VIEW_PAD - tipH);
  }
  return { top, left };
}

export function StatHelp({ stat, label }: { stat: StatHelpKey; label: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const update = () => {
      if (!buttonRef.current || !tipRef.current) return;
      setPos(placeTooltip(buttonRef.current, tipRef.current));
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, stat]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || tipRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        data-control={`stat-help-${stat}`}
        aria-label={`${label} explanation`}
        aria-expanded={open}
        aria-controls={id}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className="ml-0.5 inline-flex h-4 w-4 items-center justify-center text-[12px] leading-none text-og-muted"
      >
        ⓘ
      </button>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <span
            ref={tipRef}
            id={id}
            role="tooltip"
            data-control={`stat-help-text-${stat}`}
            className="fixed z-50 rounded-xl border border-og-border bg-og-raised px-2 py-1.5 text-left text-[11px] font-medium leading-snug text-og-text shadow-lg whitespace-normal break-words"
            style={{
              top: pos?.top ?? 0,
              left: pos?.left ?? 0,
              maxWidth: "calc(100vw - 24px)",
              width: "max-content",
              visibility: pos ? "visible" : "hidden",
            }}
          >
            {STAT_HELP[stat]}
          </span>,
          document.body
        )}
    </span>
  );
}
