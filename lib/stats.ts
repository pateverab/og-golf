/**
 * Scoring and hole-detail stats. Pure functions, no storage.
 * 9-hole and 18-hole gross scores are never averaged together.
 * Partial rounds stay out of scoring averages and WHS, but their hole stats count.
 */
import type { Course, HoleDetail, Player, PlayerRoundScore, Round } from "./types";
import {
  getHolesInPlay,
  getScoreVsParForPlayerInRound,
  getTotalScoreForPlayerInRound,
} from "./calculations";

export type ScoringLength = 9 | 18;

export interface ScoringRoundResult {
  roundId: string;
  date: string;
  courseName: string;
  totalScore: number;
  scoreVsPar: number;
  length: ScoringLength;
}

export interface LengthScoringStats {
  length: ScoringLength;
  rounds: number;
  averageScore: number | null;
  bestRound: ScoringRoundResult | null;
  worstRound: ScoringRoundResult | null;
  trend: ScoringRoundResult[];
  last5Average: number | null;
  last10Average: number | null;
}

export interface RateStat {
  num: number;
  den: number;
  pct: number;
}

export interface HoleDetailStats {
  /** Rounds that contributed at least one hole with the named data. */
  puttsRounds: number;
  puttsPerRound: number | null;
  puttsPerHole: number | null;
  puttsHoles: number;
  threePutts: number;
  threePuttHoles: number;
  gir: RateStat | null;
  girRounds: number;
  fir: RateStat | null;
  firRounds: number;
  firMissLeft: number;
  firMissRight: number;
  scramble: RateStat | null;
  scrambleRounds: number;
  penaltiesPerRound: number | null;
  penaltyRounds: number;
  penaltiesTotal: number | null;
  par3Average: number | null;
  par3Holes: number;
  par4Average: number | null;
  par4Holes: number;
  par5Average: number | null;
  par5Holes: number;
  parTypeRounds: number;
}

export function isPartialRound(round: Round): boolean {
  return round.partial === true;
}

export function holesPlayedForPlayer(round: Round, playerId: string): number {
  return round.playerScores.find((ps) => ps.playerId === playerId)?.scores.length ?? 0;
}

export function partialTagLabel(round: Round, playerId?: string | null): string | null {
  if (!isPartialRound(round)) return null;
  const n =
    playerId != null
      ? holesPlayedForPlayer(round, playerId)
      : Math.max(0, ...round.playerScores.map((ps) => ps.scores.length), 0);
  return `Partial · ${n} hole${n === 1 ? "" : "s"}`;
}

/** Complete 9- or 18-hole scoring rounds only. Partials and unfinished rounds return null. */
export function scoringLengthOf(
  round: Round,
  course: Course,
  playerScore: PlayerRoundScore
): ScoringLength | null {
  if (!round.completed || isPartialRound(round)) return null;
  if (playerScore.scores.length === 0) return null;
  const scored = new Set(playerScore.scores.map((s) => s.holeNumber));
  if (round.roundLength === 9 || round.roundLength === 18) {
    const inPlay = getHolesInPlay(course, round);
    if (inPlay.length === 0) return null;
    if (!inPlay.every((n) => scored.has(n))) return null;
    return inPlay.length <= 9 ? 9 : 18;
  }
  // Legacy rounds without roundLength: 9 scores → 9-hole bucket, 18 → 18-hole.
  if (playerScore.scores.length >= 18) return 18;
  if (playerScore.scores.length >= 9 && playerScore.scores.length < 18) return 9;
  return null;
}

function playerScoreInRound(round: Round, playerId: string): PlayerRoundScore | undefined {
  return round.playerScores.find((ps) => ps.playerId === playerId && ps.scores.length > 0);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return round1(values.reduce((a, b) => a + b, 0) / values.length);
}

function lastNAverage(results: ScoringRoundResult[], n: number): number | null {
  if (results.length === 0) return null;
  return average(results.slice(-n).map((r) => r.totalScore));
}

export function scoringResultsForPlayer(
  playerId: string,
  rounds: Round[],
  courses: Course[]
): ScoringRoundResult[] {
  const out: ScoringRoundResult[] = [];
  const ordered = [...rounds].sort((a, b) => a.date.localeCompare(b.date));
  for (const round of ordered) {
    const course = courses.find((c) => c.id === round.courseId);
    const ps = playerScoreInRound(round, playerId);
    if (!course || !ps) continue;
    const length = scoringLengthOf(round, course, ps);
    if (!length) continue;
    out.push({
      roundId: round.id,
      date: round.date,
      courseName: course.name,
      totalScore: getTotalScoreForPlayerInRound(ps, course),
      scoreVsPar: getScoreVsParForPlayerInRound(ps, course),
      length,
    });
  }
  return out;
}

export function lengthScoringStats(
  playerId: string,
  rounds: Round[],
  courses: Course[],
  length: ScoringLength
): LengthScoringStats {
  const trend = scoringResultsForPlayer(playerId, rounds, courses).filter((r) => r.length === length);
  const bestRound =
    trend.length > 0 ? trend.reduce((best, r) => (r.totalScore < best.totalScore ? r : best)) : null;
  const worstRound =
    trend.length > 0 ? trend.reduce((worst, r) => (r.totalScore > worst.totalScore ? r : worst)) : null;
  return {
    length,
    rounds: trend.length,
    averageScore: average(trend.map((r) => r.totalScore)),
    bestRound,
    worstRound,
    trend,
    last5Average: lastNAverage(trend, 5),
    last10Average: lastNAverage(trend, 10),
  };
}

function detailsOf(ps: PlayerRoundScore): HoleDetail[] {
  return ps.details ?? [];
}

function holePar(course: Course, holeNumber: number): number {
  return course.holes.find((h) => h.number === holeNumber)?.par ?? 4;
}

function holeScore(ps: PlayerRoundScore, holeNumber: number): number | undefined {
  return ps.scores.find((s) => s.holeNumber === holeNumber)?.score;
}

function rate(num: number, den: number): RateStat | null {
  if (den === 0) return null;
  return { num, den, pct: Math.round((num / den) * 100) };
}

/** Completed and partial rounds that have at least one scored hole. In-progress drafts are skipped. */
export function roundsForHoleStats(playerId: string, rounds: Round[]): Round[] {
  return rounds
    .filter((round) => {
      if (!round.completed && !isPartialRound(round)) return false;
      return Boolean(playerScoreInRound(round, playerId));
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function holeDetailStats(
  playerId: string,
  rounds: Round[],
  courses: Course[]
): HoleDetailStats {
  const eligible = roundsForHoleStats(playerId, rounds);

  let puttsRounds = 0;
  let puttsSum = 0;
  let puttsHoles = 0;
  let threePutts = 0;
  let girRounds = 0;
  let girHit = 0;
  let girKnown = 0;
  let firRounds = 0;
  let firHit = 0;
  let firKnown = 0;
  let firMissLeft = 0;
  let firMissRight = 0;
  let scrambleRounds = 0;
  let scrambleSaved = 0;
  let scrambleChances = 0;
  let penaltyRounds = 0;
  let penaltiesTotal = 0;
  let par3Sum = 0;
  let par3Holes = 0;
  let par4Sum = 0;
  let par4Holes = 0;
  let par5Sum = 0;
  let par5Holes = 0;
  let parTypeRounds = 0;

  for (const round of eligible) {
    const course = courses.find((c) => c.id === round.courseId);
    const ps = playerScoreInRound(round, playerId);
    if (!course || !ps) continue;
    const details = detailsOf(ps);

    const knownPutts = details.filter((d) => d.putts != null);
    if (knownPutts.length > 0) {
      puttsRounds += 1;
      puttsHoles += knownPutts.length;
      puttsSum += knownPutts.reduce((s, d) => s + (d.putts ?? 0), 0);
      threePutts += knownPutts.filter((d) => (d.putts ?? 0) >= 3).length;
    }

    const knownGir = details.filter((d) => d.gir != null);
    if (knownGir.length > 0) {
      girRounds += 1;
      girKnown += knownGir.length;
      girHit += knownGir.filter((d) => d.gir).length;
    }

    const par45 = new Set(course.holes.filter((h) => h.par >= 4).map((h) => h.number));
    const knownFir = details.filter((d) => d.fir != null && par45.has(d.holeNumber));
    if (knownFir.length > 0) {
      firRounds += 1;
      firKnown += knownFir.length;
      firHit += knownFir.filter((d) => d.fir).length;
      firMissLeft += knownFir.filter((d) => d.fir === false && d.teeMiss === "L").length;
      firMissRight += knownFir.filter((d) => d.fir === false && d.teeMiss === "R").length;
    }

    const missedGir = details.filter((d) => d.gir === false);
    const scrambleHoles = missedGir.filter((d) => {
      const score = holeScore(ps, d.holeNumber);
      return score != null;
    });
    if (scrambleHoles.length > 0) {
      scrambleRounds += 1;
      scrambleChances += scrambleHoles.length;
      scrambleSaved += scrambleHoles.filter((d) => {
        const score = holeScore(ps, d.holeNumber)!;
        return score <= holePar(course, d.holeNumber);
      }).length;
    }

    const knownPenalties = details.filter((d) => d.penalties != null);
    if (knownPenalties.length > 0) {
      penaltyRounds += 1;
      penaltiesTotal += knownPenalties.reduce((s, d) => s + (d.penalties ?? 0), 0);
    }

    // Scoring by par type uses complete 9/18 rounds only (same exclusion as gross averages).
    if (scoringLengthOf(round, course, ps)) {
      parTypeRounds += 1;
      for (const hs of ps.scores) {
        const par = holePar(course, hs.holeNumber);
        if (par === 3) {
          par3Sum += hs.score;
          par3Holes += 1;
        } else if (par === 4) {
          par4Sum += hs.score;
          par4Holes += 1;
        } else if (par >= 5) {
          par5Sum += hs.score;
          par5Holes += 1;
        }
      }
    }
  }

  return {
    puttsRounds,
    puttsPerRound: puttsRounds ? round1(puttsSum / puttsRounds) : null,
    puttsPerHole: puttsHoles ? round1(puttsSum / puttsHoles) : null,
    puttsHoles,
    threePutts,
    threePuttHoles: puttsHoles,
    gir: rate(girHit, girKnown),
    girRounds,
    fir: rate(firHit, firKnown),
    firRounds,
    firMissLeft,
    firMissRight,
    scramble: rate(scrambleSaved, scrambleChances),
    scrambleRounds,
    penaltiesPerRound: penaltyRounds ? round1(penaltiesTotal / penaltyRounds) : null,
    penaltyRounds,
    penaltiesTotal: penaltyRounds ? penaltiesTotal : null,
    par3Average: par3Holes ? round1(par3Sum / par3Holes) : null,
    par3Holes,
    par4Average: par4Holes ? round1(par4Sum / par4Holes) : null,
    par4Holes,
    par5Average: par5Holes ? round1(par5Sum / par5Holes) : null,
    par5Holes,
    parTypeRounds,
  };
}

export function coverageLabel(rounds: number): string {
  if (rounds <= 0) return "";
  return `from ${rounds} round${rounds === 1 ? "" : "s"}`;
}

export function defaultScoringLength(nineRounds: number, eighteenRounds: number): ScoringLength {
  if (eighteenRounds === 0 && nineRounds > 0) return 9;
  return 18;
}

export function playerHasAnyStats(player: Player, rounds: Round[], courses: Course[]): boolean {
  const nine = lengthScoringStats(player.id, rounds, courses, 9);
  const eighteen = lengthScoringStats(player.id, rounds, courses, 18);
  const holes = holeDetailStats(player.id, rounds, courses);
  return nine.rounds + eighteen.rounds > 0 || holes.puttsRounds + holes.girRounds + holes.firRounds > 0;
}
