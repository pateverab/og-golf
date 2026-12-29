import { describe, expect, it } from "vitest";
import type { ActiveRound, Course, Player, Round } from "./types";
import {
  finishRoundMissingAlert,
  firstUnscoredHoleForResume,
  holeParFor,
  isActiveRoundFullyScored,
  missingFinishScoreLines,
  resumedActiveRoundFromHistory,
  savedRoundFromActive,
  applyFinishedRoundEdits,
} from "./roundFlow";

const course: Course = {
  id: "c1",
  name: "Test",
  location: "Here",
  createdAt: "2026-01-01T00:00:00.000Z",
  holes: [
    { number: 1, par: 4 },
    { number: 2, par: 3 },
    { number: 3, par: 5 },
  ],
};

const player: Player = {
  id: "p1",
  name: "Patricio",
  handicap: 12,
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function active(scores: ActiveRound["scores"]): ActiveRound {
  return {
    id: "r1",
    courseId: "c1",
    playerIds: ["p1"],
    scores,
    startTime: "2026-06-01T12:00:00.000Z",
    roundLength: 9,
    nineSide: "front",
    startingHole: 1,
  };
}

describe("roundFlow helpers", () => {
  it("reads hole par with the same fallback as the hole screen", () => {
    expect(holeParFor(course, 2)).toBe(3);
    expect(holeParFor(course, 99)).toBe(4);
  });

  it("builds the same Finish Round alert text", () => {
    const round = active({ p1: [{ holeNumber: 1, score: 4 }] });
    const missing = missingFinishScoreLines({
      activeRound: round,
      course,
      players: [player],
      meId: "p1",
      multiplayerEnabled: false,
    });
    expect(missing).toEqual(["Patricio: holes 2, 3"]);
    expect(finishRoundMissingAlert(true, missing)).toContain(
      "Finish Round requires your score on every hole in play."
    );
  });

  it("saves an active round with the same shape as before", () => {
    const round = active({ p1: [{ holeNumber: 1, score: 5 }] });
    const saved = savedRoundFromActive(round, undefined, true);
    expect(saved).toMatchObject({
      id: "r1",
      courseId: "c1",
      date: round.startTime,
      completed: true,
      roundLength: 9,
      nineSide: "front",
      startingHole: 1,
    });
    expect(saved.playerScores).toEqual([{ playerId: "p1", scores: [{ holeNumber: 1, score: 5 }] }]);
  });

  it("resumes a history round onto the first unscored hole", () => {
    const history: Round = {
      id: "r1",
      courseId: "c1",
      date: "2026-06-01T12:00:00.000Z",
      completed: false,
      createdAt: "2026-06-01T12:00:00.000Z",
      playerScores: [{ playerId: "p1", scores: [{ holeNumber: 1, score: 4 }] }],
      roundLength: 9,
      nineSide: "front",
      startingHole: 1,
    };
    const resumed = resumedActiveRoundFromHistory(history, course);
    expect(resumed.scores.p1).toEqual([{ holeNumber: 1, score: 4 }]);
    expect(
      firstUnscoredHoleForResume({
        course,
        resumed,
        meId: "p1",
        multiplayerEnabled: false,
      })
    ).toBe(2);
    expect(
      isActiveRoundFullyScored({
        activeRound: resumed,
        course,
        singlePlayer: true,
        meId: "p1",
      })
    ).toBe(false);
  });
});

describe("finished round edits", () => {
  it("updates one hole score and detail without changing other players", () => {
    const round: Round = {
      id: "r1",
      courseId: "c1",
      date: "2026-06-01T12:00:00.000Z",
      createdAt: "2026-06-01T12:00:00.000Z",
      completed: true,
      playerScores: [
        {
          playerId: "p1",
          scores: [{ holeNumber: 1, score: 5 }],
          details: [{ holeNumber: 1, entry: "fast", putts: 2, gir: false, penalties: 0 }],
        },
        { playerId: "p2", scores: [{ holeNumber: 1, score: 4 }] },
      ],
    };
    const next = applyFinishedRoundEdits(round, "p1", [
      { holeNumber: 1, score: 4, detail: { holeNumber: 1, entry: "fast", putts: 2, gir: true, penalties: 0 } },
    ]);
    expect(next.playerScores[0].scores[0].score).toBe(4);
    expect(next.playerScores[0].details?.[0].gir).toBe(true);
    expect(next.playerScores[1].scores[0].score).toBe(4);
  });
});
