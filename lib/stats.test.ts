import { describe, expect, it } from "vitest";
import type { Course, HoleDetail, Round } from "./types";
import { getHolesInPlay } from "./calculations";
import { computeWhsForPlayer } from "./whs";
import {
  canSavePartialRound,
  savedRoundFromActive,
} from "./roundFlow";
import type { ActiveRound } from "./types";
import {
  coverageLabel,
  holeDetailStats,
  isPartialRound,
  lengthScoringStats,
  partialTagLabel,
  scoringLengthOf,
  scoringResultsForPlayer,
} from "./stats";

const PARS = [4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 5, 4, 3, 4, 4, 3, 5, 4];

function course18(): Course {
  return {
    id: "c18",
    name: "Eighteen",
    location: "Quito",
    createdAt: "2026-01-01T00:00:00.000Z",
    holes: PARS.map((par, i) => ({ number: i + 1, par, strokeIndex: i + 1 })),
    tees: [
      {
        id: "white",
        name: "White",
        color: "#ffffff",
        par: 72,
        men: { rating: 70, slope: 113 },
      },
    ],
  };
}

function scoresFor(
  course: Course,
  length: 9 | 18,
  stroke: number | ((hole: number, par: number) => number),
  nineSide: "front" | "back" = "front"
) {
  return getHolesInPlay(course, {
    roundLength: length,
    nineSide,
    startingHole: nineSide === "back" ? 10 : 1,
  }).map((holeNumber) => {
    const par = course.holes.find((h) => h.number === holeNumber)!.par;
    return {
      holeNumber,
      score: typeof stroke === "function" ? stroke(holeNumber, par) : stroke,
    };
  });
}

function makeRound(
  id: string,
  opts: {
    date: string;
    length?: 9 | 18;
    completed?: boolean;
    partial?: boolean;
    scores: { holeNumber: number; score: number }[];
    details?: HoleDetail[];
    tee?: boolean;
    nineSide?: "front" | "back";
  }
): Round {
  const length = opts.length ?? 18;
  return {
    id,
    courseId: "c18",
    date: opts.date,
    createdAt: opts.date,
    completed: opts.completed ?? true,
    roundLength: length,
    nineSide: opts.nineSide ?? "front",
    startingHole: opts.nineSide === "back" ? 10 : 1,
    playerScores: [{ playerId: "p1", scores: opts.scores, ...(opts.details ? { details: opts.details } : {}) }],
    ...(opts.partial ? { partial: true } : {}),
    ...(opts.tee
      ? {
          tee: {
            teeId: "white",
            name: "White",
            color: "#ffffff",
            gender: "men" as const,
            rating: 70,
            slope: 113,
            par: 72,
          },
        }
      : {}),
  };
}

function detailsFor(
  scores: { holeNumber: number; score: number }[],
  course: Course,
  spec: (hole: number, par: number, score: number) => HoleDetail
): HoleDetail[] {
  return scores.map((s) => {
    const par = course.holes.find((h) => h.number === s.holeNumber)!.par;
    return spec(s.holeNumber, par, s.score);
  });
}

describe("9/18 scoring split", () => {
  const course = course18();

  it("never averages a 9-hole gross with an 18-hole gross", () => {
    const nine = makeRound("n1", {
      date: "2026-02-01T00:00:00.000Z",
      length: 9,
      scores: scoresFor(course, 9, 5),
    });
    const eighteen = makeRound("e1", {
      date: "2026-02-02T00:00:00.000Z",
      length: 18,
      scores: scoresFor(course, 18, 5),
    });
    const rounds = [nine, eighteen];
    const nineStats = lengthScoringStats("p1", rounds, [course], 9);
    const eighteenStats = lengthScoringStats("p1", rounds, [course], 18);

    expect(nineStats.averageScore).toBe(45);
    expect(nineStats.bestRound?.totalScore).toBe(45);
    expect(nineStats.worstRound?.totalScore).toBe(45);
    expect(eighteenStats.averageScore).toBe(90);
    expect(eighteenStats.bestRound?.totalScore).toBe(90);
    expect(scoringResultsForPlayer("p1", rounds, [course]).map((r) => r.length)).toEqual([9, 18]);
  });

  it("computes separate best / worst / last-5 / last-10 trends per length", () => {
    const nines = [40, 42, 44, 46, 48, 50].map((total, i) =>
      makeRound(`n${i}`, {
        date: `2026-03-0${i + 1}T00:00:00.000Z`,
        length: 9,
        scores: scoresFor(course, 9, (hole) => (hole === 1 ? total - 40 : 5)),
      })
    );
    const stats = lengthScoringStats("p1", nines, [course], 9);
    expect(stats.rounds).toBe(6);
    expect(stats.bestRound?.totalScore).toBe(40);
    expect(stats.worstRound?.totalScore).toBe(50);
    expect(stats.last5Average).toBe(46);
    expect(stats.last10Average).toBe(45);
    expect(stats.trend.map((t) => t.totalScore)).toEqual([40, 42, 44, 46, 48, 50]);
  });

  it("classifies a fully scored front nine as 9 and a full 18 as 18", () => {
    const nine = makeRound("n", {
      date: "2026-02-01T00:00:00.000Z",
      length: 9,
      scores: scoresFor(course, 9, 4),
    });
    const eighteen = makeRound("e", {
      date: "2026-02-02T00:00:00.000Z",
      length: 18,
      scores: scoresFor(course, 18, 4),
    });
    expect(scoringLengthOf(nine, course, nine.playerScores[0])).toBe(9);
    expect(scoringLengthOf(eighteen, course, eighteen.playerScores[0])).toBe(18);
  });
});

describe("partial-round exclusion", () => {
  const course = course18();

  it("excludes partial rounds from 9- and 18-hole scoring averages", () => {
    const full = makeRound("full", {
      date: "2026-02-01T00:00:00.000Z",
      length: 18,
      scores: scoresFor(course, 18, 5),
    });
    const partial = makeRound("part", {
      date: "2026-02-02T00:00:00.000Z",
      length: 18,
      completed: false,
      partial: true,
      scores: scoresFor(course, 18, 3).slice(0, 6),
    });
    const stats = lengthScoringStats("p1", [full, partial], [course], 18);
    expect(stats.rounds).toBe(1);
    expect(stats.averageScore).toBe(90);
    expect(stats.bestRound?.roundId).toBe("full");
    expect(isPartialRound(partial)).toBe(true);
    expect(partialTagLabel(partial, "p1")).toBe("Partial · 6 holes");
    expect(scoringLengthOf(partial, course, partial.playerScores[0])).toBeNull();
  });

  it("does not treat a 9-hole partial as a 9-hole scoring round", () => {
    const partialNine = makeRound("p9", {
      date: "2026-02-01T00:00:00.000Z",
      length: 9,
      completed: false,
      partial: true,
      scores: scoresFor(course, 9, 4).slice(0, 5),
    });
    expect(lengthScoringStats("p1", [partialNine], [course], 9).rounds).toBe(0);
    expect(lengthScoringStats("p1", [partialNine], [course], 9).averageScore).toBeNull();
  });

  it("keeps WHS differentials unchanged: partial completed:false rounds are ignored", () => {
    const teeRound = (
      id: string,
      d: number,
      extra: { completed?: boolean; partial?: boolean; scores?: { holeNumber: number; score: number }[] } = {}
    ) =>
      makeRound(id, {
        date: `2026-04-0${d}T00:00:00.000Z`,
        length: 18,
        scores: extra.scores ?? scoresFor(course, 18, 4),
        tee: true,
        completed: extra.completed,
        partial: extra.partial,
      });
    const counted = [teeRound("a", 1), teeRound("b", 2), teeRound("c", 3)];
    const withPartial = [
      ...counted,
      teeRound("p", 4, { completed: false, partial: true, scores: scoresFor(course, 18, 4).slice(0, 8) }),
    ];
    const before = computeWhsForPlayer("p1", counted, [course]);
    const after = computeWhsForPlayer("p1", withPartial, [course]);
    expect(after.records.map((r) => r.differential)).toEqual(before.records.map((r) => r.differential));
    expect(after.index).toBe(before.index);
    expect(after.records).toHaveLength(3);
  });
});

describe("hole-detail stat formulas and denominators", () => {
  const course = course18();

  const fastDetails = (scores: { holeNumber: number; score: number }[]) =>
    detailsFor(scores, course, (hole, par, score) => {
      const putts = hole === 1 ? 3 : 2;
      const gir = score - putts <= par - 2;
      const detail: HoleDetail = {
        holeNumber: hole,
        entry: "fast",
        putts,
        gir,
        girSource: "inferred",
        penalties: hole === 2 ? 1 : 0,
      };
      if (par >= 4) detail.fir = hole % 2 === 0;
      return detail;
    });

  it("computes putts per round, putts per hole, and 3-putts from rounds that saved putts", () => {
    const scores = scoresFor(course, 18, 5);
    const withPutts = makeRound("d1", {
      date: "2026-05-01T00:00:00.000Z",
      scores,
      details: fastDetails(scores),
    });
    const legacy = makeRound("old", {
      date: "2026-04-01T00:00:00.000Z",
      scores: scoresFor(course, 18, 4),
    });
    const stats = holeDetailStats("p1", [legacy, withPutts], [course]);
    // 1 hole with 3 putts + 17 holes with 2 = 37 putts
    expect(stats.puttsRounds).toBe(1);
    expect(stats.puttsPerRound).toBe(37);
    expect(stats.puttsHoles).toBe(18);
    expect(stats.puttsPerHole).toBe(2.1);
    expect(stats.threePutts).toBe(1);
    expect(coverageLabel(stats.puttsRounds)).toBe("from 1 round");
  });

  it("excludes older rounds without HoleDetail from each denominator", () => {
    const scores = scoresFor(course, 9, 4);
    const detailed = makeRound("new", {
      date: "2026-05-02T00:00:00.000Z",
      length: 9,
      scores,
      details: fastDetails(scores),
    });
    const oldA = makeRound("oldA", {
      date: "2026-01-01T00:00:00.000Z",
      scores: scoresFor(course, 18, 6),
    });
    const oldB = makeRound("oldB", {
      date: "2026-01-02T00:00:00.000Z",
      length: 9,
      scores: scoresFor(course, 9, 5),
    });
    const stats = holeDetailStats("p1", [oldA, oldB, detailed], [course]);
    expect(stats.puttsRounds).toBe(1);
    expect(stats.girRounds).toBe(1);
    expect(stats.firRounds).toBe(1);
    expect(stats.penaltyRounds).toBe(1);
    expect(coverageLabel(6)).toBe("from 6 rounds");
  });

  it("GIR % is greens hit / holes with known GIR", () => {
    const scores = scoresFor(course, 9, (_h, par) => par); // all pars, 2 putts → GIR
    const details = detailsFor(scores, course, (hole, par) => ({
      holeNumber: hole,
      entry: "fast",
      putts: 2,
      gir: hole !== 1, // miss hole 1
      girSource: "inferred",
      penalties: 0,
      ...(par >= 4 ? { fir: true } : {}),
    }));
    const round = makeRound("g", {
      date: "2026-05-03T00:00:00.000Z",
      length: 9,
      scores,
      details,
    });
    const stats = holeDetailStats("p1", [round], [course]);
    expect(stats.gir).toEqual({ num: 8, den: 9, pct: 89 });
  });

  it("FIR % counts par 4s and 5s only, and ignores unknown FIR", () => {
    const scores = scoresFor(course, 9, 4);
    const details = detailsFor(scores, course, (hole, par) => ({
      holeNumber: hole,
      entry: "detailed",
      putts: 2,
      gir: true,
      penalties: 0,
      ...(par >= 4 ? { fir: hole !== 1 } : {}),
    }));
    // Force one par 4/5 FIR unknown
    const firUnknown = details.map((d) => (d.holeNumber === 3 ? { ...d, fir: undefined } : d));
    const round = makeRound("f", {
      date: "2026-05-04T00:00:00.000Z",
      length: 9,
      scores,
      details: firUnknown,
    });
    const stats = holeDetailStats("p1", [round], [course]);
    // Front nine pars: 4,3,5,4,4,3,4,5,4 → 7 par 4/5. Hole 3 unknown → 6 known.
    // Hole 1 missed, others hit among known except hole 1.
    expect(stats.fir?.den).toBe(6);
    expect(stats.fir?.num).toBe(5);
    expect(stats.fir?.pct).toBe(83);
  });

  it("FIR % counts Left / Right as tracked misses and skips blank fairways", () => {
    const scores = scoresFor(course, 9, 4);
    const details = detailsFor(scores, course, (hole, par) => ({
      holeNumber: hole,
      entry: "fast" as const,
      putts: 2,
      gir: true,
      penalties: 0,
      ...(par >= 4
        ? hole === 1
          ? { fir: true }
          : hole === 3
            ? { fir: false, teeMiss: "L" as const }
            : hole === 4
              ? { fir: false, teeMiss: "R" as const }
              : hole === 5
                ? {}
                : { fir: false }
        : {}),
    }));
    const round = makeRound("fir-sides", {
      date: "2026-05-04T12:00:00.000Z",
      length: 9,
      scores,
      details,
    });
    const stats = holeDetailStats("p1", [round], [course]);
    // Front nine par 4/5: holes 1,3,4,5,7,8,9. Hole 5 blank → 6 known. Hit only hole 1.
    expect(stats.fir).toEqual({ num: 1, den: 6, pct: 17 });
    expect(stats.firMissLeft).toBe(1);
    expect(stats.firMissRight).toBe(1);
  });

  it("scrambling is par or better after a missed GIR", () => {
    const scores = [
      { holeNumber: 1, score: 4 }, // par, missed GIR → save
      { holeNumber: 2, score: 4 }, // par 3, bogey, missed GIR → no save
      { holeNumber: 3, score: 5 }, // par 5, GIR hit → not a chance
    ];
    const details: HoleDetail[] = [
      { holeNumber: 1, entry: "fast", putts: 1, gir: false, penalties: 0, fir: true },
      { holeNumber: 2, entry: "fast", putts: 2, gir: false, penalties: 0 },
      { holeNumber: 3, entry: "fast", putts: 2, gir: true, penalties: 0, fir: true },
    ];
    const round = makeRound("s", {
      date: "2026-05-05T00:00:00.000Z",
      length: 9,
      completed: false,
      partial: true,
      scores,
      details,
    });
    const stats = holeDetailStats("p1", [round], [course]);
    expect(stats.scramble).toEqual({ num: 1, den: 2, pct: 50 });
    expect(stats.scrambleRounds).toBe(1);
  });

  it("counts partial-round hole stats but leaves them out of par-type scoring averages", () => {
    const fullScores = scoresFor(course, 18, (_h, par) => par);
    const full = makeRound("full", {
      date: "2026-05-06T00:00:00.000Z",
      scores: fullScores,
      details: fastDetails(fullScores),
    });
    const partialScores = scoresFor(course, 18, 7).slice(0, 4);
    const partial = makeRound("part", {
      date: "2026-05-07T00:00:00.000Z",
      completed: false,
      partial: true,
      scores: partialScores,
      details: detailsFor(partialScores, course, (hole) => ({
        holeNumber: hole,
        entry: "fast",
        putts: 2,
        gir: false,
        penalties: 1,
        fir: false,
      })),
    });
    const stats = holeDetailStats("p1", [full, partial], [course]);
    expect(stats.puttsRounds).toBe(2);
    expect(stats.puttsHoles).toBe(22);
    expect(stats.penaltyRounds).toBe(2);
    expect(stats.parTypeRounds).toBe(1);
    // Full round scored every hole at par: par 3 avg 3, par 4 avg 4, par 5 avg 5
    expect(stats.par3Average).toBe(3);
    expect(stats.par4Average).toBe(4);
    expect(stats.par5Average).toBe(5);
  });

  it("averages penalties per round only across rounds that recorded penalties", () => {
    const scores = scoresFor(course, 9, 4);
    const withPen = makeRound("pen", {
      date: "2026-05-08T00:00:00.000Z",
      length: 9,
      scores,
      details: detailsFor(scores, course, (hole) => ({
        holeNumber: hole,
        entry: "fast",
        penalties: hole === 1 ? 2 : 0,
      })),
    });
    const noPenField = makeRound("nop", {
      date: "2026-05-09T00:00:00.000Z",
      length: 9,
      scores,
      details: detailsFor(scores, course, (hole) => ({
        holeNumber: hole,
        entry: "fast",
        putts: 2,
      })),
    });
    const stats = holeDetailStats("p1", [withPen, noPenField], [course]);
    expect(stats.penaltyRounds).toBe(1);
    expect(stats.penaltiesPerRound).toBe(2);
    expect(stats.puttsRounds).toBe(1);
  });

  it("skips in-progress incomplete rounds that are not marked partial", () => {
    const live = makeRound("live", {
      date: "2026-05-10T00:00:00.000Z",
      completed: false,
      scores: scoresFor(course, 18, 4).slice(0, 3),
      details: [{ holeNumber: 1, entry: "fast", putts: 2, gir: true, penalties: 0, fir: true }],
    });
    const stats = holeDetailStats("p1", [live], [course]);
    expect(stats.puttsRounds).toBe(0);
    expect(stats.puttsPerRound).toBeNull();
  });
});

describe("partial save helpers", () => {
  const course = course18();

  function active(scores: ActiveRound["scores"]): ActiveRound {
    return {
      id: "r1",
      courseId: "c18",
      playerIds: ["p1"],
      scores,
      startTime: "2026-06-01T12:00:00.000Z",
      roundLength: 18,
      nineSide: "front",
      startingHole: 1,
      scoringMode: "fast",
    };
  }

  it("offers partial save only with at least 1 scored hole on an incomplete round", () => {
    expect(
      canSavePartialRound({
        activeRound: active({ p1: [] }),
        course,
        singlePlayer: true,
        meId: "p1",
      })
    ).toBe(false);
    expect(
      canSavePartialRound({
        activeRound: active({ p1: [{ holeNumber: 1, score: 5 }] }),
        course,
        singlePlayer: true,
        meId: "p1",
      })
    ).toBe(true);
    expect(
      canSavePartialRound({
        activeRound: active({ p1: scoresFor(course, 18, 4) }),
        course,
        singlePlayer: true,
        meId: "p1",
      })
    ).toBe(false);
  });

  it("saves a partial round with completed false and the holes played", () => {
    const round = active({
      p1: [
        { holeNumber: 1, score: 5 },
        { holeNumber: 2, score: 3 },
      ],
    });
    round.holeDetails = {
      p1: [
        { holeNumber: 1, entry: "fast", putts: 2, gir: false, fir: true, penalties: 0 },
        { holeNumber: 2, entry: "fast", putts: 1, gir: true, penalties: 0 },
      ],
    };
    const saved = savedRoundFromActive(round, undefined, false, course, {
      partial: true,
      endedAtHole: 3,
    });
    expect(saved.completed).toBe(false);
    expect(saved.partial).toBe(true);
    expect(saved.endedAtHole).toBe(3);
    expect(saved.playerScores[0].scores).toHaveLength(2);
    expect(saved.playerScores[0].details).toHaveLength(2);
  });

  it("clears the partial flag when the same round is later finished", () => {
    const finished = savedRoundFromActive(
      active({ p1: scoresFor(course, 18, 4) }),
      {
        id: "r1",
        courseId: "c18",
        date: "2026-06-01T12:00:00.000Z",
        createdAt: "2026-06-01T12:00:00.000Z",
        completed: false,
        partial: true,
        playerScores: [],
      },
      true,
      course
    );
    expect(finished.completed).toBe(true);
    expect(finished.partial).toBeUndefined();
  });
});
