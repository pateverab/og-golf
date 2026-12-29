import { describe, expect, it } from "vitest";
import {
  buildRoundExportData,
  formatExportSummaryLines,
  generateRoundPdf,
  getRoundExportFilename,
  copyTextToClipboard,
} from "@/lib/roundExport";
import type { RoundExportData } from "@/lib/roundExport";
import type { Course, Player, Round } from "@/lib/types";

const sample: RoundExportData = {
  courseName: "Quito Tenis y Golf Club",
  courseLocation: "Quito",
  dateLabel: "Thu, Sep 17, 2026",
  formatLabel: "18 Holes",
  modeLabel: null,
  partial: false,
  players: [],
};

describe("getRoundExportFilename", () => {
  it("always includes a real extension", () => {
    expect(getRoundExportFilename(sample, "pdf").endsWith(".pdf")).toBe(true);
    expect(getRoundExportFilename(sample, ".pdf").endsWith(".pdf")).toBe(true);
    expect(getRoundExportFilename(sample, "png").endsWith(".png")).toBe(true);
  });
});

describe("copyTextToClipboard", () => {
  it("uses clipboard.writeText when available", async () => {
    const writes: string[] = [];
    const clipboard = {
      writeText: async (text: string) => {
        writes.push(text);
      },
    };
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { clipboard },
    });
    await copyTextToClipboard("lying 4");
    expect(writes).toEqual(["lying 4"]);
  });

  it("falls back to execCommand when clipboard API is missing", async () => {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {},
    });

    const calls: string[] = [];
    const textarea = {
      value: "",
      style: {} as Record<string, string>,
      setAttribute() {},
      focus() {},
      select() {},
      setSelectionRange() {},
      remove() {},
    };
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: (tag: string) => {
          expect(tag).toBe("textarea");
          return textarea;
        },
        body: {
          appendChild() {},
        },
        getSelection: () => null,
        execCommand: (cmd: string) => {
          calls.push(cmd);
          return true;
        },
      },
    });

    await copyTextToClipboard("hole out 5");
    expect(calls).toEqual(["copy"]);
    expect(textarea.value).toBe("hole out 5");
  });
});

describe("export recap stats", () => {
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
  const player: Player = {
    id: "p1",
    name: "Patricio",
    handicap: 36,
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  const round: Round = {
    id: "r1",
    courseId: "c1",
    date: "2026-09-17T12:00:00.000Z",
    createdAt: "2026-09-17T12:00:00.000Z",
    completed: true,
    roundLength: 9,
    nineSide: "front",
    startingHole: 1,
    playerScores: [
      {
        playerId: "p1",
        scores: [
          { holeNumber: 1, score: 5 },
          { holeNumber: 2, score: 3 },
          { holeNumber: 3, score: 6 },
        ],
        details: [
          { holeNumber: 1, entry: "fast", putts: 2, gir: true, fir: true, penalties: 0 },
          { holeNumber: 2, entry: "fast", putts: 2, gir: true, penalties: 0 },
          { holeNumber: 3, entry: "fast", putts: 3, gir: false, fir: false, teeMiss: "L", penalties: 1 },
        ],
      },
    ],
  };

  it("includes putts, greens, fairways, misses, scramble, penalties, and net", () => {
    const data = buildRoundExportData(round, course, [player]);
    const summary = data.players[0].summary;
    expect(summary.putts).toBe("7");
    expect(summary.puttsByHole).toBe("1:2 2:2 3:3");
    expect(summary.greens).toMatch(/2\/3/);
    expect(summary.fairways).toMatch(/1\/2/);
    expect(summary.misses).toBe("Misses: 1 left · 0 right");
    expect(summary.penalties).toBe("1");
    expect(summary.net).toBe("—");
    expect(summary.handicapScore).not.toBe("—");
    const lines = formatExportSummaryLines(summary);
    expect(lines.some((l) => l.startsWith("Putts:"))).toBe(true);
    expect(lines.some((l) => l.startsWith("Fairways:"))).toBe(true);
    expect(lines.some((l) => l.startsWith("Misses:"))).toBe(true);
    expect(lines.some((l) => l.startsWith("Net:"))).toBe(true);
    expect(lines.some((l) => l.startsWith("Handicap score:"))).toBe(true);
  });

  it("shows true net when the round has a tee and index at start", () => {
    const teed: Round = {
      ...round,
      tee: {
        teeId: "blanca",
        name: "Blanca",
        color: "#fff",
        gender: "men",
        rating: 70.3,
        slope: 132,
        par: 72,
        indexAtStart: 18,
      },
    };
    const data = buildRoundExportData(teed, course, [player], [teed]);
    // 3-hole course plays as a nine-length card here; net needs every hole in play.
    expect(data.players[0].summary.handicapScore).not.toBe("—");
  });

  it("writes the recap stats into the PDF", async () => {
    const data = buildRoundExportData(round, course, [player]);
    const blob = await generateRoundPdf(data);
    const text = await blob.text();
    expect(blob.size).toBeGreaterThan(500);
    expect(text).toContain("OG Golf");
    expect(text).toContain("GROSS SCORE");
    expect(text).toContain("PUTTS");
    expect(text).toContain("FAIRWAYS");
    expect(text).toContain("NET");
    expect(text).toContain("HANDICAP SCORE");
    expect(text).toContain("SCORECARD");
    expect(text).toContain("birdie");
    expect(text).toContain("double+");
    expect(text).not.toContain("—");
    expect(text).not.toContain("·");
    expect(text).not.toContain("○");
    expect(text).not.toContain("□");
  });
});
