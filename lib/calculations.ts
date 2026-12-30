import {
  Course,
  Hole,
  Player,
  Round,
  PlayerRoundScore,
  HoleScore,
  RoundConfig,
  NineSide,
  RoundLength,
  ActiveRound,
} from "./types";
import type { Tee } from "./types";
import { ARRAYANES_SEED, QUITO_SEED } from "./tees";
import { ARRAYANES_MAP_SEED, QUITO_MAP_SEED } from "./courseMap";
import { computeWhsForPlayer } from "./whs";
// Re-export types and everything else needed by other files
export type {
  Course,
  Hole,
  Player,
  Round,
  PlayerRoundScore,
  HoleScore,
  RoundConfig,
  NineSide,
  RoundLength,
  ActiveRound,
} from "./types";
// OG index (simplified) — not a USGA Handicap Index.
// Average of score-vs-par differentials over completed full-in-play rounds.
// Rounded to 1 decimal. Can be negative. No course rating / slope.

/** Keep the player's starting value until they have this many qualifying completed rounds. */
export const MIN_COMPLETED_ROUNDS_FOR_OG_INDEX = 1;

/**
 * Build an 18-hole-equivalent differential for averaging.
 * 9-hole diffs are doubled so a Front-9 +4 is not treated as equal to an 18-hole +4.
 */
function toEighteenHoleEquivalentDifferential(
  rawDifferential: number,
  roundLength: RoundLength | undefined,
  holesScored: number
): number {
  const isNine =
    roundLength === 9 || (roundLength === undefined && holesScored > 0 && holesScored <= 9);
  // Choice: always scale 9-hole rounds ×2 to an 18-hole equivalent before averaging.
  return isNine ? rawDifferential * 2 : rawDifferential;
}

function playerHasFullInPlayScores(
  playerScoreData: PlayerRoundScore,
  course: Course,
  round: Round
): boolean {
  if (playerScoreData.scores.length === 0) return false;
  const holesInPlay = getHolesInPlay(course, {
    roundLength: round.roundLength,
    nineSide: round.nineSide,
    startingHole: round.startingHole,
  });
  if (holesInPlay.length === 0) return false;
  const scored = new Set(playerScoreData.scores.map((s) => s.holeNumber));
  return holesInPlay.every((holeNumber) => scored.has(holeNumber));
}

export function calculateHandicapForPlayer(
  playerId: string,
  completedRounds: Round[],
  courses: Course[],
  /** Preserved until this player has enough completed rounds (default 0). */
  startingHandicap: number = 0
): number {
  const differentials: number[] = [];

  for (const round of completedRounds) {
    if (!round.completed) continue;

    const course = courses.find((c) => c.id === round.courseId);
    if (!course) continue;

    const playerScoreData = round.playerScores.find((ps) => ps.playerId === playerId);
    if (!playerScoreData) continue;
    // Only finished full-in-play rounds count (finish gate already exists for new rounds).
    if (!playerHasFullInPlayScores(playerScoreData, course, round)) continue;

    const totalScore = playerScoreData.scores.reduce((sum, s) => sum + s.score, 0);
    const totalPar = playerScoreData.scores.reduce((sum, s) => {
      const hole = course.holes.find((h) => h.number === s.holeNumber);
      return sum + (hole?.par ?? 4);
    }, 0);

    const rawDiff = totalScore - totalPar;
    differentials.push(
      toEighteenHoleEquivalentDifferential(
        rawDiff,
        round.roundLength,
        playerScoreData.scores.length
      )
    );
  }

  // Do not wipe starting HCP on first load / test-data merge / finish of someone else's round.
  if (differentials.length < MIN_COMPLETED_ROUNDS_FOR_OG_INDEX) {
    return startingHandicap;
  }

  const average = differentials.reduce((a, b) => a + b, 0) / differentials.length;
  return Math.round(average * 10) / 10;
}

/** Starting/fallback HCP used until the player has enough qualifying rounds. */
export function getPlayerStartingHandicap(player: Player): number {
  return player.startingHandicap ?? player.handicap;
}

/** True when the player still displays their starting HCP (no qualifying completed rounds yet). */
export function playerUsesStartingHandicap(
  playerId: string,
  completedRounds: Round[],
  courses: Course[]
): boolean {
  // Sentinel: if still on starting, calculateHandicapForPlayer returns the starting arg unchanged.
  const sentinel = Number.MAX_SAFE_INTEGER;
  if (computeWhsForPlayer(playerId, completedRounds, courses).index !== null) return false;
  return calculateHandicapForPlayer(playerId, completedRounds, courses, sentinel) === sentinel;
}

/**
 * The old OG formula (average vs-par, 9s doubled; starting value until one
 * qualifying round). Unchanged; kept for PR 3's side-by-side view.
 */
export const legacyOgIndex = calculateHandicapForPlayer;

/**
 * Every index for one player. `handicap` (what the app shows) is the WHS Index
 * once the player has 3+ WHS differentials from tee'd rounds, otherwise the
 * legacy OG value. Both are stored so neither is lost.
 */
export function computePlayerIndexes(
  player: Player,
  rounds: Round[],
  courses: Course[]
): Pick<Player, "handicap" | "legacyOgIndex" | "whsIndex" | "indexSource"> {
  const legacy = legacyOgIndex(player.id, rounds, courses, getPlayerStartingHandicap(player));
  const whs = computeWhsForPlayer(player.id, rounds, courses).index;
  return whs === null
    ? { handicap: legacy, legacyOgIndex: legacy, whsIndex: undefined, indexSource: "legacy" }
    : { handicap: whs, legacyOgIndex: legacy, whsIndex: whs, indexSource: "whs" };
}

/** Apply computePlayerIndexes to a player; returns the same object when nothing changed. */
export function withRecalculatedIndexes(player: Player, rounds: Round[], courses: Course[]): Player {
  const next = computePlayerIndexes(player, rounds, courses);
  const same =
    player.handicap === next.handicap &&
    player.legacyOgIndex === next.legacyOgIndex &&
    player.whsIndex === next.whsIndex &&
    player.indexSource === next.indexSource;
  if (same) return player;
  const updated: Player = { ...player, ...next, updatedAt: new Date().toISOString() };
  // The first time, remember the value shown before WHS so it is never lost.
  if (player.startingHandicap === undefined) updated.startingHandicap = player.handicap;
  if (next.whsIndex === undefined) delete updated.whsIndex;
  return updated;
}

/** Recalculate every player (finish, edit, delete, import). Same array back when nothing changed. */
export function recalculateAllHandicaps(
  players: Player[],
  completedRounds: Round[],
  courses: Course[]
): Player[] {
  let changed = false;
  const out = players.map((p) => {
    const n = withRecalculatedIndexes(p, completedRounds, courses);
    if (n !== p) changed = true;
    return n;
  });
  return changed ? out : players;
}

// Score helpers for a single round / player

export function getTotalScoreForPlayerInRound(
  playerScore: PlayerRoundScore,
  course: Course
): number {
  return playerScore.scores.reduce((sum, holeScore) => sum + holeScore.score, 0);
}

export function getScoreVsParForPlayerInRound(
  playerScore: PlayerRoundScore,
  course: Course
): number {
  let totalPar = 0;
  let totalScore = 0;

  for (const hs of playerScore.scores) {
    const hole = course.holes.find((h) => h.number === hs.holeNumber);
    totalPar += hole?.par ?? 4;
    totalScore += hs.score;
  }

  return totalScore - totalPar;
}

export function getHolesPlayed(playerScore: PlayerRoundScore): number {
  return playerScore.scores.length;
}

export function is18HoleCourse(course: Course): boolean {
  return course.holes.length >= 18 || course.holes.some((h) => h.number >= 10);
}

export function getDefaultRoundConfig(course: Course): RoundConfig {
  return {
    roundLength: is18HoleCourse(course) ? 18 : 9,
    nineSide: "front",
    startingHole: 1,
  };
}

export function normalizeRoundConfig(
  course: Course,
  config?: Partial<RoundConfig>
): RoundConfig {
  const defaults = getDefaultRoundConfig(course);
  const roundLength = config?.roundLength ?? defaults.roundLength;
  const nineSide = config?.nineSide ?? defaults.nineSide;
  const startingHole = config?.startingHole ?? defaults.startingHole;

  if (!is18HoleCourse(course)) {
    return { roundLength: 9, nineSide: "front", startingHole: 1 };
  }

  if (roundLength === 9) {
    return {
      roundLength: 9,
      nineSide,
      startingHole: nineSide === "back" ? 10 : 1,
    };
  }

  return { roundLength: 18, nineSide, startingHole };
}

export function getHolesInPlay(course: Course, config?: Partial<RoundConfig>): number[] {
  const normalized = normalizeRoundConfig(course, config);
  const holeNumbers = course.holes.map((h) => h.number).sort((a, b) => a - b);

  if (normalized.roundLength === 9) {
    if (!is18HoleCourse(course)) {
      return holeNumbers;
    }
    return normalized.nineSide === "back"
      ? holeNumbers.filter((n) => n >= 10)
      : holeNumbers.filter((n) => n <= 9);
  }

  if (!is18HoleCourse(course)) {
    return holeNumbers;
  }

  if (normalized.startingHole === 10) {
    const back = holeNumbers.filter((n) => n >= 10);
    const front = holeNumbers.filter((n) => n <= 9);
    return [...back, ...front];
  }

  return holeNumbers;
}

export function getRoundFormatLabel(course: Course, config?: Partial<RoundConfig>): string {
  const normalized = normalizeRoundConfig(course, config);

  if (normalized.roundLength === 9) {
    if (!is18HoleCourse(course)) {
      return "9 Holes";
    }
    return normalized.nineSide === "back" ? "Back 9" : "Front 9";
  }

  if (normalized.startingHole === 10) {
    return "18 Holes • Start Hole 10";
  }

  return "18 Holes";
}

// Generate default 18-hole pars (all 4s) or 9-hole
export function generateDefaultHoles(holeCount: number = 18): Hole[] {
  const count = holeCount === 9 ? 9 : 18;
  return Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    par: 4,
  }));
}

// Create a suggested course template (manual only for now — real API can be added later)
export interface CourseTemplate {
  name: string;
  location: string;
  holeCount: number;
  suggestedPars?: number[];
  /** WHS stroke index per hole (1 = hardest). */
  strokeIndex?: number[];
  /** Tees with men's/women's rating + slope. */
  tees?: Tee[];
  center?: { lat: number; lng: number };
  elevationM?: number;
}

export const SUGGESTED_COURSE_TEMPLATES: CourseTemplate[] = [
  {
    name: "Quito Tenis y Golf Club",
    location: "Quito, Ecuador",
    holeCount: 18,
    suggestedPars: [4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 5, 4, 3, 4, 4, 3, 5, 4],
    strokeIndex: QUITO_SEED.strokeIndex,
    tees: QUITO_SEED.tees,
    center: QUITO_MAP_SEED.center,
    elevationM: QUITO_MAP_SEED.elevationM,
  },
  {
    name: "Arrayanes Country Club",
    location: "Quito, Ecuador",
    holeCount: 18,
    suggestedPars: [4, 4, 5, 3, 4, 5, 3, 4, 4, 4, 3, 5, 4, 3, 5, 4, 3, 4],
    strokeIndex: ARRAYANES_SEED.strokeIndex,
    tees: ARRAYANES_SEED.tees,
    center: ARRAYANES_MAP_SEED.center,
    elevationM: ARRAYANES_MAP_SEED.elevationM,
  },
];

// Quick par total helper
export function getCourseTotalPar(course: Course): number {
  return course.holes.reduce((sum, h) => sum + h.par, 0);
}

// Per-hole breakdown for a player's round (for the new detail modal)
export interface HoleBreakdown {
  holeNumber: number;
  score: number | null;
  par: number;
  vsPar: number | null;
}

export interface HandicapHistoryPoint {
  date: string;
  handicap: number;
  label: string;
  /** Which index this point shows: WHS once active, the old OG formula before. */
  source?: "whs" | "legacy";
}

/**
 * History chart points: the old OG value until the WHS index is established,
 * then the WHS index after each round (so the chart follows what the app shows).
 */
export function withWhsHistory(
  points: HandicapHistoryPoint[],
  records: Array<{ date: string; indexAfter: number | null }>
): HandicapHistoryPoint[] {
  return points.map((pt) => {
    let whs: number | null = null;
    for (const r of records) if (r.date <= pt.date && r.indexAfter !== null) whs = r.indexAfter;
    return whs === null ? { ...pt, source: "legacy" } : { ...pt, handicap: whs, source: "whs" };
  });
}

export interface PlayerRoundResult {
  roundId: string;
  date: string;
  courseName: string;
  totalScore: number;
  scoreVsPar: number;
}

export interface PlayerStats {
  totalRounds: number;
  averageScore: number;
  bestRound: PlayerRoundResult | null;
  worstRound: PlayerRoundResult | null;
  handicapHistory: HandicapHistoryPoint[];
}

export function getPlayerCompletedRounds(
  playerId: string,
  completedRounds: Round[]
): Round[] {
  return completedRounds
    .filter(
      (round) =>
        round.completed &&
        round.playerScores.some(
          (ps) => ps.playerId === playerId && ps.scores.length > 0
        )
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function getHandicapHistoryForPlayer(
  playerId: string,
  completedRounds: Round[],
  courses: Course[],
  currentHandicap?: number,
  /**
   * Value plotted before the player has a qualifying round (their starting OG
   * index). Falls back to currentHandicap for older callers.
   */
  startingHandicap?: number
): HandicapHistoryPoint[] {
  const playerRounds = getPlayerCompletedRounds(playerId, completedRounds);

  if (playerRounds.length === 0) {
    if (currentHandicap === undefined) return [];
    return [
      {
        date: new Date().toISOString(),
        handicap: currentHandicap,
        label: "Now",
      },
    ];
  }

  return playerRounds.map((round, index) => {
    const roundsUpToNow = playerRounds.slice(0, index + 1);
    const handicap = calculateHandicapForPlayer(
      playerId,
      roundsUpToNow,
      courses,
      startingHandicap ?? currentHandicap ?? 0
    );
    return {
      date: round.date,
      handicap,
      label: new Date(round.date).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
    };
  });
}

export function getPlayerStats(
  player: Player,
  completedRounds: Round[],
  courses: Course[]
): PlayerStats {
  const playerRounds = getPlayerCompletedRounds(player.id, completedRounds).filter((round) => !round.partial);
  const roundResults: PlayerRoundResult[] = [];

  for (const round of playerRounds) {
    const course = courses.find((c) => c.id === round.courseId);
    if (!course) continue;

    const playerScore = round.playerScores.find((ps) => ps.playerId === player.id);
    if (!playerScore || playerScore.scores.length === 0) continue;

    roundResults.push({
      roundId: round.id,
      date: round.date,
      courseName: course.name,
      totalScore: getTotalScoreForPlayerInRound(playerScore, course),
      scoreVsPar: getScoreVsParForPlayerInRound(playerScore, course),
    });
  }

  // Never mix 9-hole and 18-hole gross scores. Prefer 18-hole when both exist.
  const eighteen = roundResults.filter((r) => {
    const round = playerRounds.find((pr) => pr.id === r.roundId);
    const course = round ? courses.find((c) => c.id === round.courseId) : undefined;
    if (!round || !course) return false;
    return getHolesInPlay(course, round).length > 9;
  });
  const nine = roundResults.filter((r) => !eighteen.includes(r));
  const bucket = eighteen.length > 0 ? eighteen : nine;

  const totalRounds = bucket.length;
  const averageScore =
    totalRounds > 0
      ? Math.round(
          (bucket.reduce((sum, r) => sum + r.totalScore, 0) / totalRounds) * 10
        ) / 10
      : 0;

  const bestRound =
    bucket.length > 0
      ? bucket.reduce((best, r) => (r.totalScore < best.totalScore ? r : best))
      : null;

  const worstRound =
    bucket.length > 0
      ? bucket.reduce((worst, r) => (r.totalScore > worst.totalScore ? r : worst))
      : null;

  return {
    totalRounds,
    averageScore,
    bestRound,
    worstRound,
    handicapHistory: withWhsHistory(
      getHandicapHistoryForPlayer(
        player.id,
        completedRounds,
        courses,
        player.legacyOgIndex ?? player.handicap,
        getPlayerStartingHandicap(player)
      ),
      computeWhsForPlayer(player.id, completedRounds, courses).records
    ),
  };
}

export function getPlayerHoleBreakdown(
  playerScore: PlayerRoundScore,
  course: Course,
  config?: Partial<RoundConfig>
): HoleBreakdown[] {
  const holesInPlay = new Set(getHolesInPlay(course, config));

  return course.holes
    .filter((hole) => holesInPlay.has(hole.number))
    .map((hole) => {
      const scoreEntry = playerScore.scores.find((s) => s.holeNumber === hole.number);
      const score = scoreEntry ? scoreEntry.score : null;
      const vsPar = score !== null ? score - hole.par : null;
      return {
        holeNumber: hole.number,
        score,
        par: hole.par,
        vsPar,
      };
    });
}
