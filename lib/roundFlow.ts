import type {
  ActiveRound,
  Course,
  HoleDetail,
  HoleScore,
  Player,
  PlayerRoundScore,
  Round,
  ShotLog,
  TeeGender,
} from "@/lib/types";
import { getDefaultRoundConfig, getHolesInPlay } from "@/lib/calculations";
import { isActiveRoundFullyScored as readIsActiveRoundFullyScored } from "@/lib/activeRound";
import { focusPlayerIdForRound, isRoundFullyScoredFor, requiredPlayerIds } from "@/lib/me";
import { teeRatingFor } from "@/lib/tees";
import { strokesOnHole, whsIndexBefore } from "@/lib/whs";
import { detailsForSavedPlayer, scoringModeOf } from "@/lib/scoring";

/** Apply confirmed edits to a finished or partial round. Other players stay unchanged. */
export function applyFinishedRoundEdits(
  round: Round,
  playerId: string,
  edits: Array<{ holeNumber: number; score: number; detail: HoleDetail }>
): Round {
  return {
    ...round,
    playerScores: round.playerScores.map((ps) => {
      if (ps.playerId !== playerId) return ps;
      const scores = [...ps.scores];
      const details = [...(ps.details ?? [])];
      for (const edit of edits) {
        const scoreIdx = scores.findIndex((s) => s.holeNumber === edit.holeNumber);
        if (scoreIdx >= 0) scores[scoreIdx] = { holeNumber: edit.holeNumber, score: edit.score };
        else scores.push({ holeNumber: edit.holeNumber, score: edit.score });
        const detailIdx = details.findIndex((d) => d.holeNumber === edit.holeNumber);
        if (detailIdx >= 0) details[detailIdx] = edit.detail;
        else details.push(edit.detail);
      }
      scores.sort((a, b) => a.holeNumber - b.holeNumber);
      details.sort((a, b) => a.holeNumber - b.holeNumber);
      return { ...ps, scores, details };
    }),
  };
}

export function courseForActiveRound(
  courses: Course[],
  activeRound: ActiveRound | null
): Course | null {
  if (!activeRound) return null;
  return courses.find((c) => c.id === activeRound.courseId) || null;
}

export function isActiveRoundFullyScored(args: {
  activeRound: ActiveRound | null;
  course: Course | null;
  singlePlayer: boolean;
  meId: string | null;
}): boolean {
  const { activeRound, course, singlePlayer, meId } = args;
  if (!activeRound || !course) return false;
  if (singlePlayer) {
    return isRoundFullyScoredFor(activeRound, course, requiredPlayerIds(activeRound, meId, false));
  }
  return readIsActiveRoundFullyScored(activeRound, course);
}

/** Lines shown in the Finish Round alert when holes are still unscored. */
export function missingFinishScoreLines(args: {
  activeRound: ActiveRound;
  course: Course;
  players: Player[];
  meId: string | null;
  multiplayerEnabled: boolean;
}): string[] {
  const { activeRound, course, players, meId, multiplayerEnabled } = args;
  const holesInPlay = getHolesInPlay(course, activeRound);
  const missing: string[] = [];
  for (const pid of requiredPlayerIds(activeRound, meId, multiplayerEnabled)) {
    const player = players.find((p) => p.id === pid);
    const name = player?.name ?? "Player";
    const scored = new Set((activeRound.scores[pid] || []).map((s) => s.holeNumber));
    const missingHoles = holesInPlay.filter((h) => !scored.has(h));
    if (missingHoles.length > 0) {
      missing.push(`${name}: hole${missingHoles.length === 1 ? "" : "s"} ${missingHoles.join(", ")}`);
    }
  }
  return missing;
}

export function finishRoundMissingAlert(singlePlayer: boolean, missing: string[]): string {
  return (
    (singlePlayer
      ? "Finish Round requires your score on every hole in play.\n\n"
      : "Finish Round requires a score for every hole in play for every player.\n\n") +
    "Missing scores:\n" +
    missing.join("\n") +
    "\n\nEnter the remaining scores, or use Save & Continue Later."
  );
}

export function scoredHolesForPartialSave(
  activeRound: ActiveRound,
  playerId: string | null
): number {
  if (playerId) return (activeRound.scores[playerId] || []).length;
  return Math.max(0, ...activeRound.playerIds.map((pid) => (activeRound.scores[pid] || []).length), 0);
}

export function canSavePartialRound(args: {
  activeRound: ActiveRound | null;
  course: Course | null;
  singlePlayer: boolean;
  meId: string | null;
}): boolean {
  const { activeRound, course, singlePlayer, meId } = args;
  if (!activeRound || !course) return false;
  if (isActiveRoundFullyScored({ activeRound, course, singlePlayer, meId })) return false;
  return scoredHolesForPartialSave(activeRound, singlePlayer ? meId : null) >= 1;
}

export function savedRoundFromActive(
  activeRound: ActiveRound,
  existing: Round | undefined,
  markComplete: boolean,
  course?: Course | null,
  opts?: { partial?: boolean; endedAtHole?: number }
): Round {
  const mode = scoringModeOf(activeRound);
  const playerScores: PlayerRoundScore[] = activeRound.playerIds.map((pid) => {
    const scores = [...(activeRound.scores[pid] || [])];
    const details =
      course && (activeRound.scoringMode || activeRound.holeDetails || activeRound.shotLog)
        ? detailsForSavedPlayer({ mode, playerId: pid, scores, round: activeRound, course })
        : activeRound.holeDetails?.[pid];
    return {
      playerId: pid,
      scores,
      ...(details && details.length > 0 ? { details } : {}),
    };
  });
  return {
    id: activeRound.id,
    courseId: activeRound.courseId,
    date: activeRound.startTime,
    playerScores,
    completed: markComplete,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    roundLength: activeRound.roundLength,
    nineSide: activeRound.nineSide,
    startingHole: activeRound.startingHole,
    ...(activeRound.tee ? { tee: activeRound.tee } : {}),
    ...(activeRound.scoringMode ? { scoringMode: activeRound.scoringMode } : {}),
    ...(!markComplete && opts?.partial
      ? {
          partial: true,
          ...(opts.endedAtHole != null ? { endedAtHole: opts.endedAtHole } : {}),
        }
      : {}),
  };
}

export function resumedActiveRoundFromHistory(round: Round, course: Course): ActiveRound {
  const defaults = getDefaultRoundConfig(course);
  const roundConfig = {
    roundLength: round.roundLength ?? defaults.roundLength,
    nineSide: round.nineSide ?? defaults.nineSide,
    startingHole: round.startingHole ?? defaults.startingHole,
  };

  const playerIds = round.playerScores.map((ps) => ps.playerId);
  const scores: Record<string, HoleScore[]> = {};
  const holeDetails: Record<string, HoleDetail[]> = {};
  const shotLog: Record<string, ShotLog[]> = {};
  round.playerScores.forEach((ps) => {
    scores[ps.playerId] = [...ps.scores];
    if (ps.details && ps.details.length > 0) {
      holeDetails[ps.playerId] = [...ps.details];
      const shots = ps.details.flatMap((d) => d.shots || []);
      if (shots.length > 0) shotLog[ps.playerId] = shots;
    }
  });

  return {
    id: round.id,
    courseId: round.courseId,
    playerIds,
    scores,
    startTime: round.date,
    roundLength: roundConfig.roundLength,
    nineSide: roundConfig.nineSide,
    startingHole: roundConfig.startingHole,
    ...(round.tee ? { tee: round.tee } : {}),
    ...(round.scoringMode ? { scoringMode: round.scoringMode } : {}),
    ...(Object.keys(holeDetails).length > 0 ? { holeDetails } : {}),
    ...(Object.keys(shotLog).length > 0 ? { shotLog } : {}),
  };
}

export function firstUnscoredHoleForResume(args: {
  course: Course;
  resumed: ActiveRound;
  meId: string | null;
  multiplayerEnabled: boolean;
}): number {
  const { course, resumed, meId, multiplayerEnabled } = args;
  const holesInPlay = getHolesInPlay(course, resumed);
  const mustScore = requiredPlayerIds(resumed, meId, multiplayerEnabled);
  return (
    holesInPlay.find((h) =>
      !mustScore.every((pid) => (resumed.scores[pid] || []).some((s) => s.holeNumber === h))
    ) ??
    holesInPlay[holesInPlay.length - 1] ??
    resumed.startingHole
  );
}

export function strokesThisHoleForRound(args: {
  activeRound: ActiveRound;
  course: Course;
  currentHole: number;
  meId: string | null;
  rounds: Round[];
  courses: Course[];
}): number | null {
  const { activeRound, course, currentHole, meId, rounds, courses } = args;
  if (!activeRound.tee) return null; // legacy / no-tee round: nothing shown
  const focus = focusPlayerIdForRound(activeRound, meId);
  const index =
    activeRound.tee.indexAtStart ??
    (focus ? whsIndexBefore(focus, rounds, courses, activeRound.startTime) : null);
  return strokesOnHole(course, activeRound, index, currentHole);
}

export function holeParFor(course: Course, hole: number): number {
  return course.holes.find((h) => h.number === hole)?.par ?? 4;
}

export function startCourseNeedsTee(
  courses: Course[],
  selectedCourseForStart: string,
  teeGenderForStart: TeeGender
): boolean {
  const c = courses.find((cc) => cc.id === selectedCourseForStart);
  return Boolean(c?.tees?.some((t) => teeRatingFor(t, teeGenderForStart)));
}
