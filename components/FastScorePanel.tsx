"use client";

import { useEffect, useState } from "react";
import type { FastHoleDraft } from "@/lib/types";
import {
  DEFAULT_PUTTS,
  clampPutts,
  defaultFastDraft,
  girExplanation,
  inferGir,
  scoreTilesForPar,
  withDraftScore,
} from "@/lib/scoring";
import { OPTION_PRESSED_CLASS } from "@/lib/selectable";
import { clampStrokeScore } from "@/lib/activeRound";

type FastScorePanelProps = {
  holeNumber: number;
  par: number;
  draft: FastHoleDraft;
  onChange: (draft: FastHoleDraft) => void;
  compact: boolean;
};

function selectedTileClass(selected: boolean): string {
  return selected
    ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ring-2 ring-og-accent ring-offset-2 ring-offset-og-bg ${OPTION_PRESSED_CLASS}`
    : `bg-og-surface text-og-text border-og-border ${OPTION_PRESSED_CLASS}`;
}

export function FastScorePanel({ holeNumber, par, draft, onChange, compact }: FastScorePanelProps) {
  const tiles = scoreTilesForPar(par);
  const score = draft.score;
  const inferred = score != null ? inferGir(score, draft.putts, par) : null;
  const gir = draft.girOverride ?? inferred;
  const showFir = par >= 4;
  const tileH = compact ? "h-[clamp(48px,8.4dvh,64px)]" : "h-[clamp(64px,10dvh,84px)]";
  const numClass = compact ? "text-[clamp(22px,4.2dvh,30px)]" : "text-[clamp(26px,5dvh,36px)]";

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
    const next = clampPutts(draft.putts + delta, score);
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

      <div className={`grid gap-[clamp(4px,0.9dvh,8px)] ${showFir ? "grid-cols-2" : "grid-cols-1"}`}>
        <div className="rounded-2xl border-2 border-og-border bg-og-surface px-2 py-1.5 flex flex-col items-center">
          <div className="text-[10px] font-semibold tracking-wider text-og-muted">PUTTS</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => bumpPutts(-1)}
              disabled={draft.putts <= 0}
              data-control="fast-putts-minus"
              aria-label="Fewer putts"
              className="h-12 w-12 rounded-xl border-2 border-og-accent-line text-og-accent-text text-2xl font-bold disabled:opacity-40"
            >
              −
            </button>
            <span className="min-w-[2ch] text-center text-[clamp(24px,4.5dvh,34px)] font-extrabold tabular-nums" data-control="fast-putts-value">
              {draft.putts}
            </span>
            <button
              type="button"
              onClick={() => bumpPutts(1)}
              disabled={score != null && draft.putts >= score}
              data-control="fast-putts-plus"
              aria-label="More putts"
              className="h-12 w-12 rounded-xl border-2 border-og-accent-line text-og-accent-text text-2xl font-bold disabled:opacity-40"
            >
              +
            </button>
          </div>
        </div>
        {showFir && (
          <div className="rounded-2xl border-2 border-og-border bg-og-surface px-2 py-1.5 flex flex-col">
            <div className="text-[10px] font-semibold tracking-wider text-og-muted text-center">FAIRWAY HIT?</div>
            <div className="mt-1 grid grid-cols-2 gap-1.5 flex-1">
              <button
                type="button"
                onClick={() => setDraft({ fir: draft.fir === true ? undefined : true })}
                aria-pressed={draft.fir === true}
                data-control="fast-fir-yes"
                className={`min-h-12 rounded-xl border-2 text-sm font-bold ${
                  draft.fir === true
                    ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ${OPTION_PRESSED_CLASS}`
                    : `border-og-border text-og-text ${OPTION_PRESSED_CLASS}`
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setDraft({ fir: draft.fir === false ? undefined : false })}
                aria-pressed={draft.fir === false}
                data-control="fast-fir-no"
                className={`min-h-12 rounded-xl border-2 text-sm font-bold ${
                  draft.fir === false
                    ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ${OPTION_PRESSED_CLASS}`
                    : `border-og-border text-og-text ${OPTION_PRESSED_CLASS}`
                }`}
              >
                No
              </button>
            </div>
          </div>
        )}
      </div>

      {compact ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-og-border bg-og-surface px-3 min-h-12" data-control="fast-gir">
          <span className="text-sm font-semibold">
            GIR auto: {gir == null ? "—" : gir ? "Yes" : "No"}
          </span>
          <button
            type="button"
            onClick={() => setDraft({ girOverride: !(gir ?? false) })}
            data-control="fast-gir-change"
            className="text-sm font-semibold text-og-accent-text underline underline-offset-2"
          >
            Change
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-[clamp(4px,0.9dvh,8px)]">
          <div className="rounded-2xl border-2 border-og-border bg-og-surface px-3 py-2" data-control="fast-gir">
            <div className="text-[10px] font-semibold tracking-wider text-og-muted">GREEN IN REGULATION</div>
            <div className={`text-2xl font-extrabold ${gir ? "text-og-success" : "text-og-text"}`}>
              {gir == null ? "—" : gir ? "Yes" : "No"}
            </div>
            {score != null && (
              <div className="text-[11px] text-og-muted leading-tight">{girExplanation(score, draft.putts, par)}</div>
            )}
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
              className={`flex-1 min-h-12 rounded-2xl border-2 text-sm font-bold ${
                draft.pickedUp
                  ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ${OPTION_PRESSED_CLASS}`
                  : `border-og-border text-og-text ${OPTION_PRESSED_CLASS}`
              }`}
            >
              Picked up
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
            className="min-h-12 rounded-2xl border-2 border-og-penalty-border text-og-accent-text text-sm font-bold"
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
            className={`min-h-12 rounded-2xl border-2 text-sm font-bold ${
              draft.pickedUp
                ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ${OPTION_PRESSED_CLASS}`
                : `border-og-border text-og-text ${OPTION_PRESSED_CLASS}`
            }`}
          >
            Picked up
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
