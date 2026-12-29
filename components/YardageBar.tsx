"use client";

import type { Club } from "@/lib/types";
import type { GreenYardages } from "@/lib/geo";
import { gpsAccuracyPoor } from "@/lib/geo";
import { clubHintLabel } from "@/lib/bag";

interface YardageBarProps {
  compact: boolean;
  hasGreen: boolean;
  optedIn: boolean;
  yardages: GreenYardages | null;
  accuracyM: number | null;
  gpsError: string | null;
  club: Club | null;
  onEnable: () => void;
  onOpenMap: () => void;
}

export function YardageBar({
  compact,
  hasGreen,
  optedIn,
  yardages,
  accuracyM,
  gpsError,
  club,
  onEnable,
  onOpenMap,
}: YardageBarProps) {
  if (!hasGreen) return null;
  const poor = gpsAccuracyPoor(accuracyM);
  const numClass = poor ? "text-og-muted" : "text-og-text";
  const hint = clubHintLabel(club);

  return (
    <div
      className={`flex-none w-full max-w-xl mx-auto px-3 ${compact ? "pb-0.5" : "pb-1"}`}
      data-control="yardage-bar"
    >
      <div
        className={`rounded-xl border border-og-border bg-og-surface px-2 flex items-center gap-1.5 ${
          compact ? "min-h-8" : "min-h-10"
        }`}
      >
        {!optedIn ? (
          <button
            type="button"
            onClick={onEnable}
            data-control="enable-yardages"
            className="flex-1 min-w-0 text-left text-[12px] font-semibold text-og-accent-text"
          >
            Enable yardages
          </button>
        ) : yardages ? (
          <div className={`flex-1 min-w-0 flex items-baseline gap-2 tabular-nums ${numClass}`} data-control="yardage-numbers">
            <span>
              <span className="text-[10px] font-semibold text-og-muted mr-0.5">F</span>
              <span className={`${compact ? "text-sm" : "text-base"} font-extrabold`} data-control="yards-front">
                {yardages.front}
              </span>
            </span>
            <span>
              <span className="text-[10px] font-semibold text-og-muted mr-0.5">C</span>
              <span className={`${compact ? "text-sm" : "text-base"} font-extrabold`} data-control="yards-center">
                {yardages.center}
              </span>
            </span>
            <span>
              <span className="text-[10px] font-semibold text-og-muted mr-0.5">B</span>
              <span className={`${compact ? "text-sm" : "text-base"} font-extrabold`} data-control="yards-back">
                {yardages.back}
              </span>
            </span>
            <span className="text-[10px] text-og-muted" data-control="gps-accuracy">
              {accuracyM != null ? `±${Math.round(accuracyM)}m` : "GPS"}
              {poor ? " · weak" : ""}
            </span>
          </div>
        ) : (
          <div className="flex-1 min-w-0 text-[11px] text-og-muted truncate" data-control="yardage-waiting">
            {gpsError ?? "Waiting for GPS…"}
          </div>
        )}
        {hint && optedIn && yardages && !poor ? (
          <span className="shrink-0 text-[10px] font-semibold text-og-accent-text max-w-[38%] truncate" data-control="club-hint" title="Suggestion">
            {hint}
          </span>
        ) : null}
        <button
          type="button"
          onClick={onOpenMap}
          data-control="open-hole-map"
          className="shrink-0 h-7 px-2 rounded-lg border border-og-accent-line text-[11px] font-bold text-og-accent-text"
        >
          Map
        </button>
      </div>
      {hint && optedIn && yardages && !poor ? (
        <div className="sr-only">Suggestion, altitude estimate, wind not included</div>
      ) : null}
    </div>
  );
}
