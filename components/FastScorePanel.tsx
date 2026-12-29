"use client";

import { useEffect, useState } from "react";
import type { FastHoleDraft } from "@/lib/types";
import {
  DEFAULT_PUTTS,
  applyFairwayChoice,
  clampPutts,
  defaultFastDraft,
  fairwayChoiceOf,
  girPlainLabel,
  inferGir,
  maxPuttsForScore,
  scoreTilesForPar,
  withDraftScore,
  type FairwayChoice,
} from "@/lib/scoring";
import { OPTION_PRESSED_CLASS } from "@/lib/selectable";
import { clampStrokeScore } from "@/lib/activeRound";

type FastScorePanelProps = {
  holeNumber: number;
  par: number;
  draft: FastHoleDraft;
  onChange: (draft: FastHoleDraft) => void;
  compact: boolean;
  /** Net double bogey (or par+5 with no index) shown on the Picked up button. */
  pickedUpMaxScore: number;
};

function selectedTileClass(selected: boolean): string {
  return selected
    ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ring-2 ring-og-accent ring-offset-2 ring-offset-og-bg ${OPTION_PRESSED_CLASS}`
    : `bg-og-surface text-og-text border-og-border ${OPTION_PRESSED_CLASS}`;
}

const FAIRWAY_OPTIONS: Array<{ id: FairwayChoice; label: string; control: string }> = [
  { id: "left", label: "Left", control: "fast-fir-left" },
  { id: "hit", label: "Hit", control: "fast-fir-hit" },
  { id: "right", label: "Right", control: "fast-fir-right" },
];

export function FastScorePanel({
  holeNumber,
  par,
  draft,
  onChange,
  compact,
  pickedUpMaxScore,
}: FastScorePanelProps) {
  const tiles = scoreTilesForPar(par);
  const score = draft.score;
  const putts = clampPutts(draft.putts, score);
  const maxPutts = maxPuttsForScore(score);
  const inferred = score != null ? inferGir(score, putts, par) : null;
  const gir = draft.girOverride ?? inferred;
  const showFir = par >= 4;
  const fairway = fairwayChoiceOf(draft.fir, draft.teeMiss);
  const tileH = compact ? "h-[clamp(42px,7.4dvh,58px)]" : "h-[clamp(64px,10dvh,84px)]";
  const numClass = compact ? "text-[clamp(20px,3.8dvh,28px)]" : "text-[clamp(26px,5dvh,36px)]";

  const setDraft = (patch: Partial<FastHoleDraft>) => onChange({ ...draft, ...patch });

  const pickScore = (next: number) => {
    onChange(withDraftScore({ ...draft, otherOpen: false }, next));
  };

  const onTile = (tileScore: number, kind: string) => {
    if (kind === "triple" && score === tileScore) {
      setDraft({ otherOpen: true });
      return;
    }
    pickScore(tileScore);
  };

  const bumpScore = (delta: number) => {
    const current = score ?? par;
    onChange(withDraftScore(draft, clampStrokeScore(current + delta)));
  };

  const bumpPutts = (delta: number) => {
    const next = clampPutts(putts + delta, score);
    onChange({ ...draft, putts: next, puttsSource: "entered" });
  };

  const bumpPenalty = (delta: number) => {
    const max = score == null ? 14 : Math.max(0, score - 1);
    const next = Math.max(0, Math.min(max, draft.penalties + delta));
    setDraft({ penalties: next });
  };

  return (
    <div className="w-full max-w-md mx-auto flex flex-col justify-center gap-[clamp(4px,1dvh,10px)]" data-control="fast-panel">
      <div className="flex items-baseline justify-between px-0.5">
        <div className="text-[11px] font-semibold tracking-wider text-og-muted">SCORE · HOLE {holeNumber}</div>
        <div className="text-[11px] font-semibold text-og-accent-text">Fast mode</div>
      </div>

      {draft.otherOpen ? (
        <div className="flex items-center justify-center gap-4 py-1" data-control="fast-other">
          <button type="button" onClick={() => bumpScore(-1)} className="score-btn" aria-label="Decrease score" data-control="fast-other-minus">
            −
          </button>
          <div className="text-[clamp(36px,8dvh,56px)] font-extrabold tabular-nums" data-control="fast-other-value">
            {score ?? "—"}
          </div>
          <button type="button" onClick={() => bumpScore(1)} className="score-btn" aria-label="Increase score" data-control="fast-other-plus">
            +
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-[clamp(4px,0.9dvh,8px)]" role="group" aria-label="Hole score">
          {tiles.map((tile) => {
            const selected = score === tile.score;
            return (
              <button
                key={tile.kind}
                type="button"
                onClick={() => onTile(tile.score, tile.kind)}
                aria-pressed={selected}
                data-control={`fast-score-${tile.score}`}
                data-kind={tile.kind}
                className={`${tileH} rounded-2xl border-2 flex flex-col items-center justify-center leading-none transition ${selectedTileClass(selected)}`}
              >
                <span className={`${numClass} font-extrabold tabular-nums`}>{tile.score}</span>
                <span className={`mt-1 text-[clamp(11px,1.7dvh,13px)] font-semibold ${selected ? "text-og-on-accent" : "text-og-accent-text"}`}>
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className={`rounded-2xl border-2 border-og-border bg-og-surface px-2 ${compact ? "py-1 flex items-center justify-between" : "py-1.5 flex flex-col items-center"}`}>
        <div className="text-[10px] font-semibold tracking-wider text-og-muted">PUTTS</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => bumpPutts(-1)}
            disabled={putts <= 0}
            data-control="fast-putts-minus"
            aria-label="Fewer putts"
            className={`${compact ? "h-9 w-9 text-xl" : "h-12 w-12 text-2xl"} rounded-xl border-2 border-og-accent-line text-og-accent-text font-bold disabled:opacity-40`}
          >
            −
          </button>
          <span className="min-w-[2ch] text-center text-[clamp(22px,4.2dvh,34px)] font-extrabold tabular-nums" data-control="fast-putts-value">
            {putts}
          </span>
          <button
            type="button"
            onClick={() => bumpPutts(1)}
            disabled={putts >= maxPutts}
            data-control="fast-putts-plus"
            aria-label="More putts"
            className={`${compact ? "h-9 w-9 text-xl" : "h-12 w-12 text-2xl"} rounded-xl border-2 border-og-accent-line text-og-accent-text font-bold disabled:opacity-40`}
          >
            +
          </button>
        </div>
      </div>

      {showFir && (
        <div className={`rounded-2xl border-2 border-og-border bg-og-surface px-2 ${compact ? "py-1" : "py-1.5"} flex flex-col`} data-control="fast-fir">
          <div className="text-[10px] font-semibold tracking-wider text-og-muted text-center">DRIVE: FAIRWAY?</div>
          <div className="mt-1 grid grid-cols-3 gap-1.5" role="group" aria-label="Drive: fairway?">
            {FAIRWAY_OPTIONS.map((opt) => {
              const selected = fairway === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange(applyFairwayChoice(draft, opt.id))}
                  aria-pressed={selected}
                  data-control={opt.control}
                  className={`${compact ? "min-h-9" : "min-h-12"} rounded-xl border-2 text-sm font-bold ${
                    selected
                      ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ${OPTION_PRESSED_CLASS}`
                      : `border-og-border text-og-text ${OPTION_PRESSED_CLASS}`
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {compact ? (
        <div className={`flex items-center justify-between gap-2 rounded-2xl border-2 border-og-border bg-og-surface px-3 ${compact ? "min-h-10" : "min-h-12"}`} data-control="fast-gir">
          <span className="text-sm font-semibold leading-tight">
            {girPlainLabel(gir, par)}
          </span>
          <button
            type="button"
            onClick={() => setDraft({ girOverride: !(gir ?? false) })}
            data-control="fast-gir-change"
            className="shrink-0 text-sm font-semibold text-og-accent-text underline underline-offset-2"
          >
            Change
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-[clamp(4px,0.9dvh,8px)]">
          <div className="rounded-2xl border-2 border-og-border bg-og-surface px-3 py-2" data-control="fast-gir">
            <div className={`text-base font-extrabold leading-tight ${gir ? "text-og-success" : "text-og-text"}`}>
              {girPlainLabel(gir, par)}
            </div>
            <button
              type="button"
              onClick={() => setDraft({ girOverride: !(gir ?? false) })}
              data-control="fast-gir-change"
              className="mt-1 text-sm font-semibold text-og-accent-text underline underline-offset-2"
            >
              Change
            </button>
          </div>
          <div className="flex flex-col gap-[clamp(4px,0.9dvh,8px)]">
            <button
              type="button"
              onClick={() => bumpPenalty(1)}
              onContextMenu={(e) => {
                e.preventDefault();
                bumpPenalty(-1);
              }}
              data-control="fast-penalty"
              className="flex-1 min-h-12 rounded-2xl border-2 border-og-penalty-border text-og-accent-text text-sm font-bold"
            >
              + Penalty · {draft.penalties}
            </button>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  pickedUp: !draft.pickedUp,
                  score: draft.pickedUp ? par : draft.score,
                  putts: draft.pickedUp ? clampPutts(DEFAULT_PUTTS, par) : draft.putts,
                })
              }
              data-control="fast-picked-up"
              aria-pressed={Boolean(draft.pickedUp)}
              className={`flex-1 min-h-12 rounded-2xl border-2 text-sm font-bold leading-tight px-1 ${
                draft.pickedUp
                  ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ${OPTION_PRESSED_CLASS}`
                  : `border-og-border text-og-text ${OPTION_PRESSED_CLASS}`
              }`}
            >
              Picked up · {pickedUpMaxScore}
            </button>
          </div>
        </div>
      )}

      {compact && (
        <div className="grid grid-cols-2 gap-[clamp(4px,0.9dvh,8px)]">
          <button
            type="button"
            onClick={() => bumpPenalty(1)}
            data-control="fast-penalty"
            className={`${compact ? "min-h-10" : "min-h-12"} rounded-2xl border-2 border-og-penalty-border text-og-accent-text text-sm font-bold`}
          >
            + Penalty · {draft.penalties}
          </button>
          <button
            type="button"
            onClick={() =>
              setDraft({
                pickedUp: !draft.pickedUp,
                score: draft.pickedUp ? par : draft.score,
              })
            }
            data-control="fast-picked-up"
            aria-pressed={Boolean(draft.pickedUp)}
            className={`${compact ? "min-h-10" : "min-h-12"} rounded-2xl border-2 text-[12px] font-bold leading-tight px-1 ${
              draft.pickedUp
                ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ${OPTION_PRESSED_CLASS}`
                : `border-og-border text-og-text ${OPTION_PRESSED_CLASS}`
            }`}
          >
            Picked up · {pickedUpMaxScore}
          </button>
        </div>
      )}
    </div>
  );
}

export function useCompactHoleScreen(): boolean {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const update = () => setCompact(window.innerHeight < 700);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return compact;
}

export function initialFastDraft(par: number, existing?: FastHoleDraft | null): FastHoleDraft {
  return existing ?? defaultFastDraft(par);
}
