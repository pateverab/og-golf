/**
 * Fast / Detailed scoring helpers. Pure functions, no storage.
 * Distances elsewhere in the product are yards; this module only stores scores.
 */
import type {
  ActiveRound,
  Course,
  FastHoleDraft,
  HoleDetail,
  HoleEntry,
  MissSide,
  PuttsSource,
  ScoringMode,
  ShotLog,
} from "./types";
import { clampStrokeScore } from "./activeRound";
import { NO_INDEX_MAX_OVER_PAR, netDoubleBogey } from "./whs";

export const DEFAULT_PUTTS = 2;
export const MAX_PUTTS = 6;
export const SCORE_CAP = 15;

export function scoringModeOf(round: { scoringMode?: ScoringMode } | null | undefined): ScoringMode {
  return round?.scoringMode === "fast" ? "fast" : "detailed";
}

export interface ScoreTile {
  score: number;
  label: string;
  kind: "ace" | "eagle" | "birdie" | "par" | "bogey" | "double" | "triple";
}

/** Six par-relative tiles: eagle-or-better through triple+. */
export function scoreTilesForPar(par: number): ScoreTile[] {
  const p = Math.max(3, Math.min(6, Math.round(par) || 4));
  const eagle = Math.max(1, p - 2);
  const tiles: ScoreTile[] = [
    {
      score: eagle,
      label: p === 3 ? "Ace" : "Eagle",
      kind: p === 3 ? "ace" : "eagle",
    },
    { score: p - 1, label: "Birdie", kind: "birdie" },
    { score: p, label: "Par", kind: "par" },
    { score: p + 1, label: "Bogey", kind: "bogey" },
    { score: p + 2, label: "Double", kind: "double" },
    { score: p + 3, label: "Triple+", kind: "triple" },
  ];
  return tiles.map((t) => ({ ...t, score: clampStrokeScore(t.score) }));
}

export function tileForScore(par: number, score: number): ScoreTile | null {
  return scoreTilesForPar(par).find((t) => t.score === score) ?? null;
}

/** GIR when the golfer reached the green in regulation: score − putts ≤ par − 2. */
export function inferGir(score: number, putts: number, par: number): boolean {
  return score - putts <= par - 2;
}

export function girExplanation(score: number, putts: number, par: number): string {
  const onIn = score - putts;
  const need = par - 2;
  return `auto: ${score} − ${putts} putts = on in ${onIn}${onIn <= need ? "" : ` (need ${need})`}`;
}

/** Plain-English GIR line for the hole screen. */
export function girPlainLabel(gir: boolean | null, par: number): string {
  if (gir == null) return "Green result unknown";
  const need = Math.max(1, par - 2);
  return gir ? `On green in ${need} ✓` : "Missed green in regulation";
}

export type FairwayChoice = "left" | "hit" | "right";

/** Map stored FIR + miss side to the Fast Left / Hit / Right control. Old `fir: false` has no side. */
export function fairwayChoiceOf(fir: boolean | undefined, teeMiss?: MissSide): FairwayChoice | null {
  if (fir === true) return "hit";
  if (fir === false && teeMiss === "L") return "left";
  if (fir === false && teeMiss === "R") return "right";
  return null;
}

export function applyFairwayChoice(
  draft: FastHoleDraft,
  choice: FairwayChoice
): FastHoleDraft {
  const current = fairwayChoiceOf(draft.fir, draft.teeMiss);
  if (current === choice) {
    const next = { ...draft };
    delete next.fir;
    delete next.teeMiss;
    return next;
  }
  if (choice === "hit") {
    const next = { ...draft, fir: true };
    delete next.teeMiss;
    return next;
  }
  return { ...draft, fir: false, teeMiss: choice === "left" ? "L" : "R" };
}

export function firMissLabel(detail: Pick<HoleDetail, "fir" | "teeMiss"> | undefined): string {
  if (!detail || detail.fir == null) return "—";
  if (detail.fir) return "Hit";
  if (detail.teeMiss === "L") return "Left";
  if (detail.teeMiss === "R") return "Right";
  return "Miss";
}

export function firMissSummary(details: HoleDetail[] | undefined, par45: Set<number>): string | null {
  const list = details || [];
  let left = 0;
  let right = 0;
  for (const d of list) {
    if (!par45.has(d.holeNumber) || d.fir !== false) continue;
    if (d.teeMiss === "L") left += 1;
    else if (d.teeMiss === "R") right += 1;
  }
  if (left === 0 && right === 0) return null;
  return `Misses: ${left} left · ${right} right`;
}

/** Putts cannot exceed score − 1: at least one stroke is needed to reach the green. */
export function maxPuttsForScore(score: number | null): number {
  if (score == null) return MAX_PUTTS;
  return Math.min(MAX_PUTTS, Math.max(0, score - 1));
}

export function clampPutts(putts: number, score: number | null): number {
  const max = maxPuttsForScore(score);
  if (!Number.isFinite(putts)) return Math.min(DEFAULT_PUTTS, max);
  return Math.max(0, Math.min(max, Math.floor(putts)));
}

export function defaultFastDraft(par: number): FastHoleDraft {
  const score = clampStrokeScore(par);
  return {
    score,
    putts: clampPutts(DEFAULT_PUTTS, score),
    puttsSource: "default",
    penalties: 0,
  };
}

export function draftFromDetail(detail: HoleDetail | undefined, score: number | null, par: number): FastHoleDraft {
  if (!detail && score == null) return defaultFastDraft(par);
  const nextScore = score ?? defaultFastDraft(par).score;
  const putts = detail?.putts ?? clampPutts(DEFAULT_PUTTS, nextScore);
  return {
    score: nextScore,
    putts: clampPutts(putts, nextScore),
    puttsSource: detail?.puttsSource ?? (detail?.putts != null ? "entered" : "default"),
    ...(detail?.fir !== undefined ? { fir: detail.fir } : {}),
    ...(detail?.teeMiss === "L" || detail?.teeMiss === "R" ? { teeMiss: detail.teeMiss } : {}),
    ...(detail?.girSource === "override" && detail.gir !== undefined ? { girOverride: detail.gir } : {}),
    penalties: detail?.penalties ?? 0,
    ...(detail?.pickedUp ? { pickedUp: true } : {}),
  };
}

export function withDraftScore(draft: FastHoleDraft, score: number): FastHoleDraft {
  const next = clampStrokeScore(score);
  return {
    ...draft,
    score: next,
    putts: clampPutts(draft.putts, next),
    pickedUp: false,
  };
}

export function pickedUpScore(par: number, strokesReceived: number | null): number {
  if (strokesReceived == null) return clampStrokeScore(par + NO_INDEX_MAX_OVER_PAR);
  return clampStrokeScore(netDoubleBogey(par, strokesReceived));
}

export function commitFastDraft(
  draft: FastHoleDraft,
  holeNumber: number,
  par: number
): { score: number; detail: HoleDetail } | null {
  if (draft.pickedUp) {
    const score = draft.score ?? clampStrokeScore(par);
    return {
      score,
      detail: {
        holeNumber,
        entry: "fast",
        pickedUp: true,
        penalties: draft.penalties,
      },
    };
  }
  if (draft.score == null) return null;
  const score = clampStrokeScore(draft.score);
  const putts = clampPutts(draft.putts, score);
  const inferred = inferGir(score, putts, par);
  const gir = draft.girOverride ?? inferred;
  const girSource = draft.girOverride === undefined ? "inferred" : "override";
  const detail: HoleDetail = {
    holeNumber,
    entry: "fast",
    putts,
    puttsSource: draft.puttsSource,
    gir,
    girSource,
    penalties: Math.max(0, Math.min(score - 1, draft.penalties)),
  };
  if (par >= 4 && draft.fir !== undefined) {
    detail.fir = draft.fir;
    if (draft.fir === false && (draft.teeMiss === "L" || draft.teeMiss === "R")) {
      detail.teeMiss = draft.teeMiss;
    }
  }
  return { score, detail };
}

export function getHoleDetail(
  round: ActiveRound,
  playerId: string,
  holeNumber: number
): HoleDetail | undefined {
  return round.holeDetails?.[playerId]?.find((d) => d.holeNumber === holeNumber);
}

export function getFastDraft(
  round: ActiveRound,
  playerId: string,
  holeNumber: number
): FastHoleDraft | undefined {
  return round.fastDrafts?.[playerId]?.[holeNumber];
}

function withPlayerDetails(round: ActiveRound, playerId: string, details: HoleDetail[]): ActiveRound {
  const holeDetails = { ...(round.holeDetails || {}) };
  if (details.length === 0) delete holeDetails[playerId];
  else holeDetails[playerId] = details;
  const next: ActiveRound = { ...round };
  if (Object.keys(holeDetails).length === 0) delete next.holeDetails;
  else next.holeDetails = holeDetails;
  return next;
}

export function withHoleDetail(round: ActiveRound, playerId: string, detail: HoleDetail): ActiveRound {
  const list = [...(round.holeDetails?.[playerId] || [])].filter((d) => d.holeNumber !== detail.holeNumber);
  list.push(detail);
  list.sort((a, b) => a.holeNumber - b.holeNumber);
  return withPlayerDetails(round, playerId, list);
}

export function withoutHoleDetail(round: ActiveRound, playerId: string, holeNumber: number): ActiveRound {
  const list = (round.holeDetails?.[playerId] || []).filter((d) => d.holeNumber !== holeNumber);
  return withPlayerDetails(round, playerId, list);
}

export function withFastDraft(
  round: ActiveRound,
  playerId: string,
  holeNumber: number,
  draft: FastHoleDraft | null
): ActiveRound {
  const playerMap = { ...(round.fastDrafts?.[playerId] || {}) };
  if (!draft) delete playerMap[holeNumber];
  else playerMap[holeNumber] = draft;
  const fastDrafts = { ...(round.fastDrafts || {}) };
  if (Object.keys(playerMap).length === 0) delete fastDrafts[playerId];
  else fastDrafts[playerId] = playerMap;
  const next: ActiveRound = { ...round };
  if (Object.keys(fastDrafts).length === 0) delete next.fastDrafts;
  else next.fastDrafts = fastDrafts;
  return next;
}

/** Manual score edits drop the live log and mark that hole's detail unknown. */
export function unknownManualDetail(holeNumber: number): HoleDetail {
  return { holeNumber, entry: "manual" };
}

function shotsForHole(shots: ShotLog[] | undefined, holeNumber: number): ShotLog[] {
  return (shots || []).filter((s) => s.holeNumber === holeNumber).sort((a, b) => a.stroke - b.stroke);
}

/**
 * Derive Detailed stats from the lie log. Lie = where the stroke was played from.
 * Incomplete or inconsistent logs become unknown rather than guessed.
 */
export function deriveDetailedHoleDetail(args: {
  holeNumber: number;
  par: number;
  score: number;
  shots: ShotLog[];
}): HoleDetail {
  const { holeNumber, par, score, shots } = args;
  const log = shotsForHole(shots, holeNumber);
  if (log.length === 0 || log.length !== score) {
    return { holeNumber, entry: "detailed" };
  }
  const strokes = log.map((s) => s.stroke);
  const sequential = strokes.every((n, i) => n === i + 1);
  if (!sequential) return { holeNumber, entry: "detailed" };

  const putts = clampPutts(log.filter((s) => !s.penalty && s.lie === "green").length, score);
  const penalties = log.filter((s) => s.penalty).length;

  let fir: boolean | undefined;
  let teeMiss: MissSide | undefined;
  if (par >= 4) {
    const afterTee = log.find((s) => s.stroke === 2);
    if (!afterTee) fir = undefined;
    else if (log[0]?.penalty && afterTee.lie === "tee") fir = false;
    else if (afterTee.lie === "fairway") fir = true;
    else if (afterTee.lie) fir = false;
    const teeShot = log[0];
    if (fir === false && (teeShot?.miss === "L" || teeShot?.miss === "R")) {
      teeMiss = teeShot.miss;
    }
  }

  let gir: boolean | undefined;
  const firstGreen = log.find((s) => !s.penalty && s.lie === "green");
  if (firstGreen) {
    gir = firstGreen.stroke - 1 <= par - 2;
  } else if (log.every((s) => s.penalty || s.lie)) {
    gir = score <= par - 2;
  }

  const detail: HoleDetail = {
    holeNumber,
    entry: "detailed",
    shots: log,
    putts,
    puttsSource: "entered",
    penalties,
  };
  if (fir !== undefined) detail.fir = fir;
  if (teeMiss) detail.teeMiss = teeMiss;
  if (gir !== undefined) {
    detail.gir = gir;
    detail.girSource = "derived";
  }
  return detail;
}

/** Commit every pending Fast draft so Finish / save never drops the last hole. */
export function withCommittedFastDrafts(round: ActiveRound, course: Course): ActiveRound {
  if (scoringModeOf(round) !== "fast" || !round.fastDrafts) return round;
  let next = round;
  for (const pid of round.playerIds) {
    const drafts = next.fastDrafts?.[pid] || {};
    for (const [holeKey, draft] of Object.entries(drafts)) {
      const holeNumber = Number(holeKey);
      const par = course.holes.find((h) => h.number === holeNumber)?.par ?? 4;
      const ready = draft.score == null ? defaultFastDraft(par) : draft;
      const result = commitFastDraft(ready, holeNumber, par);
      if (!result) continue;
      const scores = [...(next.scores[pid] || [])];
      const idx = scores.findIndex((s) => s.holeNumber === holeNumber);
      if (idx >= 0) scores[idx] = { holeNumber, score: result.score };
      else scores.push({ holeNumber, score: result.score });
      scores.sort((a, b) => a.holeNumber - b.holeNumber);
      next = {
        ...next,
        scores: { ...next.scores, [pid]: scores },
      };
      next = withHoleDetail(next, pid, result.detail);
      next = withFastDraft(next, pid, holeNumber, null);
    }
  }
  return next;
}

export function detailsForSavedPlayer(args: {
  mode: ScoringMode;
  playerId: string;
  scores: { holeNumber: number; score: number }[];
  round: ActiveRound;
  course: Course;
}): HoleDetail[] {
  const { mode, playerId, scores, round, course } = args;
  const existing = round.holeDetails?.[playerId] || [];
  const shots = round.shotLog?.[playerId] || [];
  return scores
    .slice()
    .sort((a, b) => a.holeNumber - b.holeNumber)
    .map((s) => {
      const stored = existing.find((d) => d.holeNumber === s.holeNumber);
      if (stored && stored.entry !== "detailed") return stored;
      if (mode === "detailed" || stored?.entry === "detailed") {
        const par = course.holes.find((h) => h.number === s.holeNumber)?.par ?? 4;
        return deriveDetailedHoleDetail({
          holeNumber: s.holeNumber,
          par,
          score: s.score,
          shots,
        });
      }
      if (stored) return stored;
      return { holeNumber: s.holeNumber, entry: mode === "fast" ? "fast" : "legacy" };
    });
}

export function recapStats(details: HoleDetail[] | undefined, scores: { holeNumber: number; score: number }[], course: Course) {
  const list = details || [];
  const knownPutts = list.filter((d) => d.putts != null);
  const knownGir = list.filter((d) => d.gir != null);
  const par45 = new Set(course.holes.filter((h) => h.par >= 4).map((h) => h.number));
  const knownFir = list.filter((d) => d.fir != null && par45.has(d.holeNumber));
  const missedGir = list.filter((d) => d.gir === false);
  const scrambled = missedGir.filter((d) => {
    const score = scores.find((s) => s.holeNumber === d.holeNumber)?.score;
    const par = course.holes.find((h) => h.number === d.holeNumber)?.par;
    return score != null && par != null && score <= par;
  });
  const penalties = list.filter((d) => d.penalties != null);
  const threePutts = knownPutts.filter((d) => (d.putts ?? 0) >= 3);

  const ratio = (num: number, den: number) => (den === 0 ? null : { num, den, pct: Math.round((num / den) * 100) });

  return {
    putts: knownPutts.length ? knownPutts.reduce((s, d) => s + (d.putts ?? 0), 0) : null,
    puttsHoles: knownPutts.length,
    gir: ratio(knownGir.filter((d) => d.gir).length, knownGir.length),
    fir: ratio(knownFir.filter((d) => d.fir).length, knownFir.length),
    firMisses: firMissSummary(list, par45),
    scramble: ratio(scrambled.length, missedGir.length),
    penalties: penalties.length ? penalties.reduce((s, d) => s + (d.penalties ?? 0), 0) : null,
    penaltyHoles: penalties.filter((d) => (d.penalties ?? 0) > 0).map((d) => d.holeNumber),
    threePuttHoles: threePutts.map((d) => d.holeNumber),
    greensMissed: knownGir.filter((d) => d.gir === false).length,
    knownGir: knownGir.length,
  };
}

/** Empty / cleared manual field: leave the hole unscored. Never invent par. */
export function manualBlurAction(raw: string): "keep" | "clear" | "set" {
  const trimmed = raw.trim();
  if (trimmed === "") return "clear";
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return "clear";
  return "set";
}

export function parseManualScore(raw: string): number | null {
  if (manualBlurAction(raw) !== "set") return null;
  return clampStrokeScore(parseInt(raw, 10));
}

export type { HoleEntry, PuttsSource };
