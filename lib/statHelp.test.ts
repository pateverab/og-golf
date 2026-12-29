import { describe, expect, it } from "vitest";
import { STAT_HELP } from "@/lib/statHelp";

describe("STAT_HELP", () => {
  it("explains handicap score and OG Index in plain English", () => {
    expect(STAT_HELP.handicapScore).toBe(
      "Your score for handicap purposes. Any really bad hole is capped at net double bogey (par + 2 + your handicap strokes on that hole). This is the score used to calculate your OG Index."
    );
    expect(STAT_HELP.ogIndex).toBe(
      "Calculated the same way as an official World Handicap System index (best 8 of your last 20 rounds), but unofficial because it isn't posted through a golf federation."
    );
  });
});
