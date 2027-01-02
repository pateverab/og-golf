import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BAG_CARRIES_MIGRATION_KEY,
  fillMissingDefaultCarries,
  migrateMeBagCarries,
  migrateMeBagCarriesOnce,
  PATRICIO_DEFAULT_CARRIES,
  seedPatricioBag,
} from "./bag";
import type { Club, Player } from "./types";

const now = "2026-12-29T12:00:00.000Z";

function bagWithoutCarries(): Club[] {
  return seedPatricioBag().map((c) => {
    const { carryManual: _carry, ...rest } = c;
    return rest;
  });
}

function player(id: string, bag?: Club[]): Player {
  return { id, name: id === "me" ? "Patricio" : "Guest", handicap: 18, bag, updatedAt: now };
}

let data: Map<string, string>;
beforeEach(() => {
  data = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, String(value));
      },
      removeItem: (key: string) => {
        data.delete(key);
      },
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Patricio default carries", () => {
  it("seeds starting sea-level carries on every club except the putter", () => {
    const bag = seedPatricioBag();
    for (const club of bag) {
      if (club.type === "putter") {
        expect(club.carryManual).toBeUndefined();
      } else {
        expect(club.carryManual).toBe(PATRICIO_DEFAULT_CARRIES[club.label]);
      }
    }
    expect(PATRICIO_DEFAULT_CARRIES["Callaway Elyte Max Fast 12°"]).toBe(190);
    expect(PATRICIO_DEFAULT_CARRIES["SW 55°"]).toBe(65);
  });
});

describe("default carry migration", () => {
  it("fills blanks on Me's matching clubs and leaves other players alone", () => {
    const meBag = bagWithoutCarries();
    const guestBag = bagWithoutCarries();
    const next = migrateMeBagCarries([player("me", meBag), player("guest", guestBag)], "me");

    expect(next[0].bag!.find((c) => c.label === "XR 6 iron")?.carryManual).toBe(140);
    expect(next[0].bag!.find((c) => c.label === "Odyssey DFX putter")?.carryManual).toBeUndefined();
    expect(next[1].bag!.every((c) => c.carryManual === undefined)).toBe(true);
    expect(next[1].bag).toBe(guestBag);
  });

  it("keeps a carry the player already typed", () => {
    const bag = bagWithoutCarries().map((c) =>
      c.label === "XR 7 iron" ? { ...c, carryManual: 125 } : c
    );
    const filled = fillMissingDefaultCarries(bag);
    expect(filled.find((c) => c.label === "XR 7 iron")?.carryManual).toBe(125);
    expect(filled.find((c) => c.label === "XR 6 iron")?.carryManual).toBe(140);
  });

  it("treats null carry as blank and ignores a renamed club", () => {
    const bag = bagWithoutCarries().map((c) => {
      if (c.label === "XR PW 44°") return { ...c, carryManual: null as unknown as undefined };
      if (c.label === "XR 8 iron") return { ...c, label: "My 8 iron" };
      return c;
    });
    const filled = fillMissingDefaultCarries(bag);
    expect(filled.find((c) => c.label === "XR PW 44°")?.carryManual).toBe(95);
    expect(filled.find((c) => c.label === "My 8 iron")?.carryManual).toBeUndefined();
  });

  it("runs once: fills blanks, then leaves later blanks alone", () => {
    const start = [player("me", bagWithoutCarries())];
    const first = migrateMeBagCarriesOnce(start, "me");
    expect(first[0].bag!.find((c) => c.label === "XR 9 iron")?.carryManual).toBe(110);
    expect(window.localStorage.getItem(BAG_CARRIES_MIGRATION_KEY)).toBe("1");

    const cleared = first.map((p) => ({
      ...p,
      bag: p.bag!.map((c) => (c.label === "XR 9 iron" ? { ...c, carryManual: undefined } : c)),
    }));
    const second = migrateMeBagCarriesOnce(cleared, "me");
    expect(second).toBe(cleared);
    expect(second[0].bag!.find((c) => c.label === "XR 9 iron")?.carryManual).toBeUndefined();
  });
});
