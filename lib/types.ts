// Core domain types for OG Golf

export interface Hole {
  number: number;
  par: number;
  /** WHS stroke index (handicap allocation order), 1 = hardest. Unique per course. Optional on legacy courses. */
  strokeIndex?: number;
}

/** Whose rating/slope applies on a tee. */
export type TeeGender = "men" | "women";

/** Course rating + slope for one gender on one tee (18 holes). */
export interface TeeRating {
  rating: number;
  slope: number;
}

/** A set of tees on a course. Each gender's rating is optional. */
export interface Tee {
  id: string;
  name: string;
  /** CSS color for the tee marker, e.g. "#1e4fd8". */
  color: string;
  par: number;
  men?: TeeRating;
  women?: TeeRating;
}

/**
 * The tee a round was played from, snapshotted at round start so later
 * course/tee edits never rewrite history.
 */
export interface RoundTee {
  teeId: string;
  name: string;
  color: string;
  gender: TeeGender;
  rating: number;
  slope: number;
  par: number;
  /** OG Index shown when the round started (drives strokes received on the hole screen). */
  indexAtStart?: number;
}

/** WGS84 point. Distances in this app are yards. */
export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Tap-to-set hole geometry. Green center is required for live yardages.
 * Tee is at least one point; per-tee-set points are optional.
 */
export interface HoleMap {
  holeNumber: number;
  /** Default tee (used when the round's tee has no dedicated point). */
  tee?: LatLng;
  /** Optional tee points keyed by course tee id. */
  tees?: Record<string, LatLng>;
  green?: LatLng;
  greenFront?: LatLng;
  greenBack?: LatLng;
}

export interface Course {
  id: string;
  name: string;
  location: string;
  holes: Hole[]; // Array of pars per hole. Length determines total holes.
  createdAt: string;
  /** Tees with rating/slope (WHS). Absent on legacy courses. */
  tees?: Tee[];
  /** Map start / fallback center. Absent until setup or a known-course seed. */
  center?: LatLng;
  /** Course elevation in metres, used for the altitude club-hint estimate. */
  elevationM?: number;
  /** Per-hole tee / green points. Absent on courses without a hole map. */
  holeMaps?: HoleMap[];
}

export interface Player {
  id: string;
  name: string;
  nickname?: string;
  /** Current OG index shown in UI (starting until ≥1 qualifying round, then calculated). */
  handicap: number;
  /** Stored starting/fallback HCP; used when player has no qualifying completed rounds. */
  startingHandicap?: number;
  /** OG index from the legacy formula (avg vs-par, starting value until 1 round). Kept for comparison. */
  legacyOgIndex?: number;
  /** WHS Handicap Index from tee'd rounds; absent with fewer than 3 differentials. */
  whsIndex?: number;
  /** Which value `handicap` currently shows. */
  indexSource?: "whs" | "legacy";
  /** Which tee ratings apply by default (men's when absent). */
  gender?: TeeGender;
  /** Optional; distances in this app are yards. */
  handedness?: "left" | "right";
  distanceUnit?: "yards" | "meters";
  /** My Bag. Absent until seeded or edited. Club identity is always `Club.id`. */
  bag?: Club[];
  updatedAt: string;
}

export interface HoleScore {
  holeNumber: number;
  score: number; // Actual strokes taken
}

export type ScoringMode = "fast" | "detailed";
export type HoleEntry = "fast" | "detailed" | "manual" | "voice" | "legacy";
export type MissSide = "L" | "C" | "R";
export type GirSource = "inferred" | "override" | "derived";
export type PuttsSource = "default" | "entered";

/** Per-hole stats saved at finish. Absent fields mean unknown, never guessed. */
export interface HoleDetail {
  holeNumber: number;
  entry: HoleEntry;
  putts?: number;
  fir?: boolean;
  gir?: boolean;
  girSource?: GirSource;
  penalties?: number;
  pickedUp?: boolean;
  shots?: ShotLog[];
  /** Tee-shot miss side. `L` / `R` with `fir: false`. Absent on old boolean misses. */
  teeMiss?: MissSide;
  lostBalls?: number;
  puttsSource?: PuttsSource;
}

export interface PlayerRoundScore {
  playerId: string;
  scores: HoleScore[]; // One entry per hole played
  /** Per-hole Fast / Detailed stats. Absent on legacy rounds. */
  details?: HoleDetail[];
}

/** Club identity is always `id`, never type+loft. Stored for later bag / GPS work. */
export interface Club {
  id: string;
  type: string;
  label: string;
  loft?: number;
  brand?: string;
  model?: string;
  shaft?: string;
  flex?: string;
  inBag: boolean;
  carryManual?: number;
  totalManual?: number;
  source: "estimate" | "manual" | "tracked";
}

/** Uncommitted Fast-mode values for the hole currently being scored. */
export interface FastHoleDraft {
  score: number | null;
  putts: number;
  puttsSource: PuttsSource;
  fir?: boolean;
  /** Left / right miss when `fir` is false. Absent when Hit, blank, or an old Yes/No miss. */
  teeMiss?: MissSide;
  girOverride?: boolean;
  penalties: number;
  pickedUp?: boolean;
  otherOpen?: boolean;
}

export type NineSide = "front" | "back";
export type RoundLength = 9 | 18;

export interface RoundConfig {
  roundLength: RoundLength;
  nineSide: NineSide;
  startingHole: 1 | 10;
}

export interface Round {
  id: string;
  courseId: string;
  date: string; // ISO string
  playerScores: PlayerRoundScore[];
  completed: boolean; // User can mark round as finished
  createdAt: string;
  roundLength?: RoundLength;
  nineSide?: NineSide;
  startingHole?: 1 | 10;
  /** Tee played (snapshot). Absent = legacy round. */
  tee?: RoundTee;
  /** Mode the round was started in. Absent = legacy (Detailed clicker). */
  scoringMode?: ScoringMode;
  /** Ended early. `completed` stays false so WHS / stats already exclude it. */
  partial?: boolean;
  endedAtHole?: number;
}

// Helper type for the live round in progress (not yet saved)
/** Optional starting zone for a live swing (not stored on HoleScore). */
export type Lie = "tee" | "fairway" | "rough" | "bunker" | "green" | "other";

/** One mid-hole swing / penalty recorded while the live clicker is active. */
export interface ShotLog {
  holeNumber: number;
  stroke: number;
  lie?: Lie;
  penalty?: boolean;
  clubId?: string;
  lat?: number;
  lng?: number;
  accuracyM?: number;
  ts?: string;
  miss?: MissSide;
}

export interface ActiveRound {
  id: string; // Stable Round id for upserting incomplete drafts in golf_rounds
  courseId: string;
  playerIds: string[];
  scores: Record<string, HoleScore[]>; // playerId -> scores
  /** In-progress mid-hole tap counts. Not a committed HoleScore until hole-out. */
  liveStrokes?: Record<string, Record<number, number>>; // playerId -> holeNumber -> count (0+)
  /** Optional per-shot lie / penalty log. Never required for Hole Out. */
  shotLog?: Record<string, ShotLog[]>; // playerId -> shots
  startTime: string;
  roundLength: RoundLength;
  nineSide: NineSide;
  startingHole: 1 | 10;
  /** Tee played (snapshot taken at round start). Absent = legacy round. */
  tee?: RoundTee;
  /** Fast (default for new rounds) or Detailed clicker. Absent = Detailed. */
  scoringMode?: ScoringMode;
  /** Committed per-hole details while the round is in play. */
  holeDetails?: Record<string, HoleDetail[]>;
  /** Uncommitted Fast selections, restored on pause / resume. */
  fastDrafts?: Record<string, Record<number, FastHoleDraft>>;
}

// For past round display + calculations
export interface RoundSummary {
  round: Round;
  course: Course;
  playerResults: Array<{
    player: Player;
    totalScore: number;
    scoreVsPar: number;
    holesPlayed: number;
  }>;
}
