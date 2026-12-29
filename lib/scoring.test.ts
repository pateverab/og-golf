import { describe, expect, it } from "vitest";
import type { ActiveRound, Course, Round, ShotLog } from "./types";
import {
  applyFairwayChoice,
  clampPutts,
  commitFastDraft,
  defaultFastDraft,
  deriveDetailedHoleDetail,
  detailsForSavedPlayer,
  draftFromDetail,
  fairwayChoiceOf,
  girPlainLabel,
  inferGir,
  maxPuttsForScore,
  pickedUpScore,
  withDraftScore,
  manualBlurAction,
  parseManualScore,
  recapStats,
  scoreTilesForPar,
  scoringModeOf,
} from "./scoring";
import { savedRoundFromActive, resumedActiveRoundFromHistory } from "./roundFlow";
import { isStoredActiveRound } from "./backup";

const course: Course = {
  id: "c1",
  name: "Quito Tenis y Golf Club",
  location: "Quito",
  createdAt: "2026-01-01T00:00:00.000Z",
  holes: [
    { number: 1, par: 4 },
    { number: 2, par: 3 },
    { number: 3, par: 5 },
  ],
};

describe("score tiles", () => {
  it("maps par 3 / 4 / 5 to the spec labels", () => {
    expect(scoreTilesForPar(4).map((t) => [t.score, t.label])).toEqual([
      [2, "Eagle"],
      [3, "Birdie"],
      [4, "Par"],
      [5, "Bogey"],
      [6, "Double"],
      [7, "Triple+"],
    ]);
    expect(scoreTilesForPar(3)[0]).toMatchObject({ score: 1, label: "Ace" });
    expect(scoreTilesForPar(5)[0]).toMatchObject({ score: 3, label: "Eagle" });
  });
});

describe("GIR inference", () => {
  it("is score − putts ≤ par − 2", () => {
    expect(inferGir(4, 2, 4)).toBe(true);
    expect(inferGir(5, 2, 4)).toBe(false);
    expect(inferGir(3, 2, 3)).toBe(true);
    expect(inferGir(5, 2, 5)).toBe(true);
  });

  it("treats a chip-in (0 putts) as not GIR unless the remaining strokes still fit", () => {
    expect(inferGir(3, 0, 4)).toBe(false);
    expect(inferGir(2, 0, 4)).toBe(true);
    expect(inferGir(1, 0, 3)).toBe(true);
  });

  it("counts penalties through the score", () => {
    expect(inferGir(5, 2, 4)).toBe(false);
  });
});

describe("Fast draft commit", () => {
  it("defaults score to par and putts to 2, with puttsSource default", () => {
    const draft = defaultFastDraft(4);
    expect(draft.score).toBe(4);
    expect(draft.putts).toBe(2);
    expect(draft.puttsSource).toBe("default");
    const committed = commitFastDraft(draft, 1, 4);
    expect(committed?.score).toBe(4);
    expect(committed?.detail).toMatchObject({
      holeNumber: 1,
      entry: "fast",
      putts: 2,
      puttsSource: "default",
      gir: true,
      girSource: "inferred",
      penalties: 0,
    });
  });

  it("records an entered putt count and a fairway on par 4", () => {
    const committed = commitFastDraft(
      { ...defaultFastDraft(4), putts: 3, puttsSource: "entered", fir: false },
      1,
      4
    );
    expect(committed?.detail.putts).toBe(3);
    expect(committed?.detail.puttsSource).toBe("entered");
    expect(committed?.detail.fir).toBe(false);
    expect(committed?.detail.gir).toBe(true);
  });

  it("stores Left / Hit / Right and clears a second tap", () => {
    const hit = applyFairwayChoice(defaultFastDraft(4), "hit");
    expect(hit).toMatchObject({ fir: true });
    expect(hit.teeMiss).toBeUndefined();
    const left = applyFairwayChoice(hit, "left");
    expect(left).toMatchObject({ fir: false, teeMiss: "L" });
    const cleared = applyFairwayChoice(left, "left");
    expect(cleared.fir).toBeUndefined();
    expect(cleared.teeMiss).toBeUndefined();
    expect(fairwayChoiceOf(true)).toBe("hit");
    expect(fairwayChoiceOf(false, "R")).toBe("right");
    expect(fairwayChoiceOf(false)).toBeNull();
  });

  it("commits Left / Hit / Right and leaves a blank fairway untracked", () => {
    const left = commitFastDraft({ ...defaultFastDraft(4), fir: false, teeMiss: "L" }, 1, 4);
    expect(left?.detail).toMatchObject({ fir: false, teeMiss: "L" });
    const hit = commitFastDraft({ ...defaultFastDraft(4), fir: true }, 1, 4);
    expect(hit?.detail.fir).toBe(true);
    expect(hit?.detail.teeMiss).toBeUndefined();
    const blank = commitFastDraft(defaultFastDraft(4), 1, 4);
    expect(blank?.detail.fir).toBeUndefined();
    expect(blank?.detail.teeMiss).toBeUndefined();
    const restored = draftFromDetail(left?.detail, 4, 4);
    expect(restored).toMatchObject({ fir: false, teeMiss: "L" });
  });

  it("uses plain GIR words from par", () => {
    expect(girPlainLabel(true, 4)).toBe("On green in 2 ✓");
    expect(girPlainLabel(false, 4)).toBe("Missed green in regulation");
    expect(girPlainLabel(true, 3)).toBe("On green in 1 ✓");
    expect(girPlainLabel(true, 5)).toBe("On green in 3 ✓");
  });

  it("does not invent a score when the draft has none", () => {
    expect(commitFastDraft({ ...defaultFastDraft(4), score: null }, 1, 4)).toBeNull();
  });

  it("caps putts at score − 1, including 0 putts on a hole-in-one", () => {
    expect(maxPuttsForScore(4)).toBe(3);
    expect(maxPuttsForScore(1)).toBe(0);
    expect(clampPutts(4, 4)).toBe(3);
    expect(clampPutts(2, 1)).toBe(0);
    expect(clampPutts(2, 4)).toBe(2);
    const lowered = withDraftScore({ ...defaultFastDraft(4), putts: 3, puttsSource: "entered" }, 2);
    expect(lowered.putts).toBe(1);
    const committed = commitFastDraft(
      { ...defaultFastDraft(4), score: 4, putts: 4, puttsSource: "entered" },
      1,
      4
    );
    expect(committed?.detail.putts).toBe(3);
    expect(committed?.detail.gir).toBe(true);
    const ace = commitFastDraft({ ...defaultFastDraft(3), score: 1, putts: 2 }, 2, 3);
    expect(ace?.detail.putts).toBe(0);
    expect(ace?.detail.gir).toBe(true);
  });

  it("keeps picked-up scoring on the existing helper", () => {
    expect(pickedUpScore(4, 2)).toBe(8);
    expect(pickedUpScore(4, null)).toBe(9);
  });
});

describe("Detailed derivations", () => {
  const par4: ShotLog[] = [
    { holeNumber: 1, stroke: 1, lie: "tee" },
    { holeNumber: 1, stroke: 2, lie: "fairway" },
    { holeNumber: 1, stroke: 3, lie: "green" },
    { holeNumber: 1, stroke: 4, lie: "green" },
  ];

  it("counts putts, FIR and derived GIR from the lie log", () => {
    const detail = deriveDetailedHoleDetail({ holeNumber: 1, par: 4, score: 4, shots: par4 });
    expect(detail).toMatchObject({
      entry: "detailed",
      putts: 2,
      fir: true,
      gir: true,
      girSource: "derived",
      penalties: 0,
    });
  });

  it("clamps Detailed putts so they cannot exceed score − 1", () => {
    const allGreen: ShotLog[] = [
      { holeNumber: 1, stroke: 1, lie: "green" },
      { holeNumber: 1, stroke: 2, lie: "green" },
      { holeNumber: 1, stroke: 3, lie: "green" },
      { holeNumber: 1, stroke: 4, lie: "green" },
    ];
    expect(deriveDetailedHoleDetail({ holeNumber: 1, par: 4, score: 4, shots: allGreen }).putts).toBe(3);
    const ace: ShotLog[] = [{ holeNumber: 2, stroke: 1, lie: "green" }];
    expect(deriveDetailedHoleDetail({ holeNumber: 2, par: 3, score: 1, shots: ace }).putts).toBe(0);
  });

  it("marks FIR missed when the tee shot finds the green or rough", () => {
    const shots: ShotLog[] = [
      { holeNumber: 1, stroke: 1, lie: "tee" },
      { holeNumber: 1, stroke: 2, lie: "green" },
      { holeNumber: 1, stroke: 3, lie: "green" },
    ];
    expect(deriveDetailedHoleDetail({ holeNumber: 1, par: 4, score: 3, shots }).fir).toBe(false);
  });

  it("marks a hole-out from off the green as GIR only when score ≤ par − 2", () => {
    const chipIn: ShotLog[] = [
      { holeNumber: 1, stroke: 1, lie: "tee" },
      { holeNumber: 1, stroke: 2, lie: "fairway" },
      { holeNumber: 1, stroke: 3, lie: "rough" },
    ];
    expect(deriveDetailedHoleDetail({ holeNumber: 1, par: 4, score: 3, shots: chipIn }).gir).toBe(false);
    const eagleChip: ShotLog[] = [
      { holeNumber: 1, stroke: 1, lie: "tee" },
      { holeNumber: 1, stroke: 2, lie: "fairway" },
    ];
    expect(deriveDetailedHoleDetail({ holeNumber: 1, par: 4, score: 2, shots: eagleChip }).gir).toBe(true);
  });

  it("marks detail unknown when the log does not match the committed score", () => {
    const detail = deriveDetailedHoleDetail({ holeNumber: 1, par: 4, score: 5, shots: par4 });
    expect(detail.putts).toBeUndefined();
    expect(detail.gir).toBeUndefined();
    expect(detail.fir).toBeUndefined();
    expect(detail.entry).toBe("detailed");
  });
});

describe("empty manual entry", () => {
  it("does not save par when the field is empty or cleared", () => {
    expect(manualBlurAction("")).toBe("clear");
    expect(manualBlurAction("   ")).toBe("clear");
    expect(parseManualScore("")).toBeNull();
    expect(manualBlurAction("4")).toBe("set");
    expect(parseManualScore("4")).toBe(4);
  });
});

describe("back-compat loading of old rounds", () => {
  const legacy: Round = {
    id: "old",
    courseId: "c1",
    date: "2026-06-01T12:00:00.000Z",
    completed: true,
    createdAt: "2026-06-01T12:00:00.000Z",
    playerScores: [{ playerId: "p1", scores: [{ holeNumber: 1, score: 5 }] }],
    roundLength: 9,
    nineSide: "front",
    startingHole: 1,
  };

  it("loads a saved round that has no details or scoringMode", () => {
    expect(legacy.scoringMode).toBeUndefined();
    expect(legacy.playerScores[0].details).toBeUndefined();
    const resumed = resumedActiveRoundFromHistory(legacy, course);
    expect(resumed.scores.p1).toEqual([{ holeNumber: 1, score: 5 }]);
    expect(resumed.scoringMode).toBeUndefined();
    expect(scoringModeOf(resumed)).toBe("detailed");
  });

  it("saves a Detailed round with derived details and still accepts a legacy active round", () => {
    const active: ActiveRound = {
      id: "r1",
      courseId: "c1",
      playerIds: ["p1"],
      scores: { p1: [{ holeNumber: 1, score: 4 }] },
      startTime: "2026-06-01T12:00:00.000Z",
      roundLength: 9,
      nineSide: "front",
      startingHole: 1,
      scoringMode: "detailed",
      shotLog: {
        p1: [
          { holeNumber: 1, stroke: 1, lie: "tee" },
          { holeNumber: 1, stroke: 2, lie: "fairway" },
          { holeNumber: 1, stroke: 3, lie: "green" },
          { holeNumber: 1, stroke: 4, lie: "green" },
        ],
      },
    };
    const saved = savedRoundFromActive(active, undefined, true, course);
    expect(saved.scoringMode).toBe("detailed");
    expect(saved.playerScores[0].details?.[0]).toMatchObject({ putts: 2, fir: true, gir: true });

    const oldActive = {
      round: {
        id: "a1",
        courseId: "c1",
        playerIds: ["p1"],
        scores: { p1: [{ holeNumber: 1, score: 4 }] },
        startTime: "2026-06-01T12:00:00.000Z",
        roundLength: 9,
        nineSide: "front",
        startingHole: 1,
      },
      currentHole: 1,
    };
    expect(isStoredActiveRound(oldActive)).toBe(true);
  });

  it("accepts a Fast in-progress backup with drafts and details", () => {
    const stored = {
      round: {
        id: "f1",
        courseId: "c1",
        playerIds: ["p1"],
        scores: { p1: [{ holeNumber: 1, score: 4 }] },
        startTime: "2026-06-01T12:00:00.000Z",
        roundLength: 9,
        nineSide: "front" as const,
        startingHole: 1 as const,
        scoringMode: "fast" as const,
        holeDetails: {
          p1: [{ holeNumber: 1, entry: "fast" as const, putts: 2, puttsSource: "default" as const, gir: true, girSource: "inferred" as const }],
        },
        fastDrafts: { p1: { 2: defaultFastDraft(3) } },
      },
      currentHole: 2,
    };
    expect(isStoredActiveRound(stored)).toBe(true);
  });
});

describe("recap stats", () => {
  it("shows unknown as empty rather than zero", () => {
    const stats = recapStats(undefined, [{ holeNumber: 1, score: 4 }], course);
    expect(stats.putts).toBeNull();
    expect(stats.gir).toBeNull();
    expect(stats.fir).toBeNull();
  });

  it("counts FIR from Hit / Left / Right, skips blanks, and still counts old boolean misses", () => {
    const details = [
      { holeNumber: 1, entry: "fast" as const, fir: true },
      { holeNumber: 2, entry: "fast" as const, fir: false, teeMiss: "L" as const },
      { holeNumber: 3, entry: "fast" as const, fir: false, teeMiss: "R" as const },
      { holeNumber: 4, entry: "fast" as const },
      { holeNumber: 5, entry: "fast" as const, fir: false },
    ];
    const scores = [
      { holeNumber: 1, score: 4 },
      { holeNumber: 2, score: 5 },
      { holeNumber: 3, score: 5 },
      { holeNumber: 4, score: 4 },
      { holeNumber: 5, score: 5 },
    ];
    const wide: Course = {
      ...course,
      holes: [
        { number: 1, par: 4 },
        { number: 2, par: 4 },
        { number: 3, par: 5 },
        { number: 4, par: 4 },
        { number: 5, par: 4 },
      ],
    };
    const stats = recapStats(details, scores, wide);
    expect(stats.fir).toEqual({ num: 1, den: 4, pct: 25 });
    expect(stats.firMisses).toBe("Misses: 1 left · 1 right");
  });
});

describe("detailsForSavedPlayer", () => {
  it("keeps Fast details already committed on the active round", () => {
    const round: ActiveRound = {
      id: "r1",
      courseId: "c1",
      playerIds: ["p1"],
      scores: { p1: [{ holeNumber: 1, score: 4 }] },
      startTime: "2026-06-01T12:00:00.000Z",
      roundLength: 9,
      nineSide: "front",
      startingHole: 1,
      scoringMode: "fast",
      holeDetails: {
        p1: [{ holeNumber: 1, entry: "fast", putts: 2, gir: true, girSource: "inferred" }],
      },
    };
    const details = detailsForSavedPlayer({
      mode: "fast",
      playerId: "p1",
      scores: round.scores.p1,
      round,
      course,
    });
    expect(details[0].entry).toBe("fast");
    expect(details[0].putts).toBe(2);
  });
});
