"use client";

import { useMemo, useState } from "react";
import type { Course, FastHoleDraft, HoleDetail, PlayerRoundScore, Round } from "@/lib/types";
import { getHolesInPlay } from "@/lib/calculations";
import {
  commitFastDraft,
  defaultFastDraft,
  draftFromDetail,
  pickedUpScore,
} from "@/lib/scoring";
import { strokesOnHole } from "@/lib/whs";
import { FastScorePanel, useCompactHoleScreen } from "@/components/FastScorePanel";

export type FinishedHoleEdit = {
  holeNumber: number;
  score: number;
  detail: HoleDetail;
};

export function FinishedRoundEditor({
  round,
  course,
  playerScore,
  onSave,
  onCancel,
}: {
  round: Round;
  course: Course;
  playerScore: PlayerRoundScore;
  onSave: (edits: FinishedHoleEdit[]) => void;
  onCancel: () => void;
}) {
  const holes = getHolesInPlay(course, round);
  const compact = useCompactHoleScreen();
  const [holeNumber, setHoleNumber] = useState(holes[0] ?? 1);
  const [drafts, setDrafts] = useState<Record<number, FastHoleDraft>>(() => {
    const next: Record<number, FastHoleDraft> = {};
    for (const n of holes) {
      const par = course.holes.find((h) => h.number === n)?.par ?? 4;
      const score = playerScore.scores.find((s) => s.holeNumber === n)?.score ?? null;
      const detail = playerScore.details?.find((d) => d.holeNumber === n);
      next[n] = draftFromDetail(detail, score, par);
    }
    return next;
  });

  const par = course.holes.find((h) => h.number === holeNumber)?.par ?? 4;
  const draft = drafts[holeNumber] ?? defaultFastDraft(par);
  const strokes = strokesOnHole(course, round, round.tee?.indexAtStart ?? null, holeNumber);
  const maxScore = pickedUpScore(par, strokes);

  const save = () => {
    const edits: FinishedHoleEdit[] = [];
    for (const n of holes) {
      const holePar = course.holes.find((h) => h.number === n)?.par ?? 4;
      const current = drafts[n] ?? defaultFastDraft(holePar);
      const ready = current.pickedUp
        ? { ...current, score: pickedUpScore(holePar, strokesOnHole(course, round, round.tee?.indexAtStart ?? null, n)) }
        : current;
      const committed = commitFastDraft(ready, n, holePar);
      if (!committed) continue;
      edits.push({ holeNumber: n, score: committed.score, detail: committed.detail });
    }
    onSave(edits);
  };

  const holeButtons = useMemo(() => holes, [holes]);

  return (
    <div className="mt-3 rounded-2xl border-2 border-og-accent-line bg-og-surface p-3" data-control="finished-edit">
      <div className="text-sm font-semibold mb-2">Editing scores</div>
      <div className="flex gap-1.5 overflow-x-auto pb-2" data-control="finished-edit-holes">
        {holeButtons.map((n) => {
          const score = drafts[n]?.pickedUp
            ? pickedUpScore(course.holes.find((h) => h.number === n)?.par ?? 4, strokesOnHole(course, round, round.tee?.indexAtStart ?? null, n))
            : drafts[n]?.score;
          return (
            <button
              key={n}
              type="button"
              onClick={() => setHoleNumber(n)}
              data-control={`finished-edit-hole-${n}`}
              className={`shrink-0 min-w-11 h-11 rounded-xl border-2 text-sm font-bold ${
                n === holeNumber ? "bg-og-accent text-og-on-accent border-og-chip-selected-border" : "border-og-border"
              }`}
            >
              {n}
              <span className="block text-[10px] font-semibold">{score ?? "—"}</span>
            </button>
          );
        })}
      </div>
      <FastScorePanel
        holeNumber={holeNumber}
        par={par}
        compact={compact}
        pickedUpMaxScore={maxScore}
        draft={draft.pickedUp ? { ...draft, score: maxScore } : draft}
        onChange={(next) => setDrafts((prev) => ({ ...prev, [holeNumber]: next }))}
      />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          data-control="finished-edit-cancel"
          className="h-12 rounded-2xl border-2 border-og-border font-bold"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          data-control="finished-edit-save"
          className="h-12 rounded-2xl bg-og-accent text-og-on-accent font-bold"
        >
          Save
        </button>
      </div>
    </div>
  );
}
