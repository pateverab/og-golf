"use client";

import { useEffect, useId, useRef, useState } from "react";
import { STAT_HELP, type StatHelpKey } from "@/lib/statHelp";

export function StatHelp({ stat, label }: { stat: StatHelpKey; label: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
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
    <span ref={rootRef} className="relative inline-flex">
      <button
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
      {open && (
        <span
          id={id}
          role="tooltip"
          data-control={`stat-help-text-${stat}`}
          className="absolute left-1/2 top-full z-20 mt-1 w-44 -translate-x-1/2 rounded-xl border border-og-border bg-og-raised px-2 py-1.5 text-left text-[11px] font-medium leading-snug text-og-text shadow-lg"
        >
          {STAT_HELP[stat]}
        </span>
      )}
    </span>
  );
}
