import type { Club, Player } from "./types";
import { generateId } from "./utils";
import { playsLikeYards } from "./altitude";

export const BAG_LIMIT = 14;

type SeedClub = Omit<Club, "id">;

/** localStorage flag so the one-time default-carry fill runs only once. */
export const BAG_CARRIES_MIGRATION_KEY = "og-bag-carries-v1";

/** Patricio's 13-club bag. Hybrid and iron lofts stay blank until he edits them. */
export const PATRICIO_BAG_SEED: SeedClub[] = [
  { type: "driver", label: "Callaway Elyte Max Fast 12°", loft: 12, brand: "Callaway", model: "Elyte Max Fast", inBag: true, source: "manual", carryManual: 190 },
  { type: "wood", label: "Callaway XR 3W 16.5°", loft: 16.5, brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 170 },
  { type: "hybrid", label: "XR 4H", brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 160 },
  { type: "hybrid", label: "XR 5H", brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 150 },
  { type: "iron", label: "XR 6 iron", brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 140 },
  { type: "iron", label: "XR 7 iron", brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 130 },
  { type: "iron", label: "XR 8 iron", brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 120 },
  { type: "iron", label: "XR 9 iron", brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 110 },
  { type: "wedge", label: "XR PW 44°", loft: 44, brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 95 },
  { type: "wedge", label: "50° Callaway XR (A)", loft: 50, brand: "Callaway", model: "XR", inBag: true, source: "manual", carryManual: 80 },
  { type: "wedge", label: "50° Ping", loft: 50, brand: "Ping", inBag: true, source: "manual", carryManual: 80 },
  { type: "wedge", label: "SW 55°", loft: 55, inBag: true, source: "manual", carryManual: 65 },
  { type: "putter", label: "Odyssey DFX putter", brand: "Odyssey", model: "DFX", inBag: true, source: "manual" },
];

/** Sea-level starting carries keyed by the exact seed club label. Putter has none. */
export const PATRICIO_DEFAULT_CARRIES: Readonly<Record<string, number>> = Object.fromEntries(
  PATRICIO_BAG_SEED.filter((c) => typeof c.carryManual === "number").map((c) => [c.label, c.carryManual as number])
);

export function makeClub(partial: Partial<Club> & Pick<Club, "label">): Club {
  return {
    id: partial.id ?? generateId(),
    type: partial.type ?? "iron",
    label: partial.label,
    loft: partial.loft,
    brand: partial.brand,
    model: partial.model,
    shaft: partial.shaft,
    flex: partial.flex,
    inBag: partial.inBag ?? true,
    carryManual: partial.carryManual,
    totalManual: partial.totalManual,
    source: partial.source ?? "manual",
  };
}

export function seedPatricioBag(): Club[] {
  return PATRICIO_BAG_SEED.map((c) => makeClub(c));
}

export function playerHasBag(player: Player | null | undefined): boolean {
  return Array.isArray(player?.bag) && player!.bag!.length > 0;
}

/** Seed Patricio's bag onto Me when that player has no bag yet. */
export function seedBagIfNeeded(players: Player[], meId: string | null | undefined): Player[] {
  if (!meId) return players;
  let changed = false;
  const next = players.map((p) => {
    if (p.id !== meId || playerHasBag(p)) return p;
    changed = true;
    return { ...p, bag: seedPatricioBag(), updatedAt: new Date().toISOString() };
  });
  return changed ? next : players;
}

function carryIsBlank(value: unknown): boolean {
  return value === undefined || value === null;
}

/** Fill blank carries on clubs whose label exactly matches a Patricio default. */
export function fillMissingDefaultCarries(bag: Club[]): Club[] {
  let changed = false;
  const next = bag.map((club) => {
    const carry = PATRICIO_DEFAULT_CARRIES[club.label];
    if (carry === undefined || !carryIsBlank(club.carryManual)) return club;
    changed = true;
    return { ...club, carryManual: carry };
  });
  return changed ? next : bag;
}

/**
 * Fill blank default carries on the Me player's bag only.
 * Existing typed carries are left alone. Other players are not touched.
 */
export function migrateMeBagCarries(players: Player[], meId: string | null | undefined): Player[] {
  if (!meId) return players;
  let changed = false;
  const next = players.map((p) => {
    if (p.id !== meId || !Array.isArray(p.bag)) return p;
    const bag = fillMissingDefaultCarries(p.bag);
    if (bag === p.bag) return p;
    changed = true;
    return { ...p, bag, updatedAt: new Date().toISOString() };
  });
  return changed ? next : players;
}

type FlagStorage = Pick<Storage, "getItem" | "setItem">;

function defaultFlagStorage(): FlagStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * One-time fill of Patricio's default carries on Me's bag.
 * Guarded by `og-bag-carries-v1` so later loads never overwrite a carry he typed
 * after the first run. Call after seedBagIfNeeded so a newly seeded bag exists.
 */
export function migrateMeBagCarriesOnce(
  players: Player[],
  meId: string | null | undefined,
  storage: FlagStorage | null = defaultFlagStorage()
): Player[] {
  if (!meId) return players;
  if (storage) {
    try {
      if (storage.getItem(BAG_CARRIES_MIGRATION_KEY)) return players;
    } catch {
      // Storage blocked: still fill in memory so the hint can show this session.
    }
  }
  const next = migrateMeBagCarries(players, meId);
  if (storage) {
    try {
      storage.setItem(BAG_CARRIES_MIGRATION_KEY, "1");
    } catch {
      // ignore
    }
  }
  return next;
}

export function clubsInBag(bag: Club[] | undefined): Club[] {
  return (bag ?? []).filter((c) => c.inBag !== false);
}

export function bagOverLimit(bag: Club[] | undefined): boolean {
  return clubsInBag(bag).length > BAG_LIMIT;
}

export function isPutter(club: Club): boolean {
  return club.type === "putter" || /putter/i.test(club.label);
}

/**
 * Club whose typical carry is closest at or above the altitude-adjusted
 * distance. Putters are skipped. Returns null when no club has a carry.
 */
export function suggestClub(
  gpsYards: number,
  bag: Club[] | undefined,
  elevationM?: number | null
): Club | null {
  if (!Number.isFinite(gpsYards) || gpsYards <= 0) return null;
  const needed = playsLikeYards(gpsYards, elevationM);
  const candidates = clubsInBag(bag).filter(
    (c) => !isPutter(c) && typeof c.carryManual === "number" && Number.isFinite(c.carryManual) && c.carryManual > 0
  );
  if (candidates.length === 0) return null;
  const covering = candidates
    .filter((c) => (c.carryManual as number) >= needed)
    .sort((a, b) => (a.carryManual as number) - (b.carryManual as number));
  if (covering.length > 0) return covering[0];
  return candidates.reduce((best, c) => ((c.carryManual as number) > (best.carryManual as number) ? c : best));
}

export function clubHintLabel(club: Club | null): string | null {
  if (!club) return null;
  return `Club: ${club.label}`;
}

export function normalizeBag(raw: unknown): Club[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const clubs: Club[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const c = item as Partial<Club>;
    if (typeof c.id !== "string" || !c.id || typeof c.label !== "string") continue;
    clubs.push(
      makeClub({
        id: c.id,
        type: typeof c.type === "string" ? c.type : "iron",
        label: c.label,
        loft: typeof c.loft === "number" ? c.loft : undefined,
        brand: typeof c.brand === "string" ? c.brand : undefined,
        model: typeof c.model === "string" ? c.model : undefined,
        shaft: typeof c.shaft === "string" ? c.shaft : undefined,
        flex: typeof c.flex === "string" ? c.flex : undefined,
        inBag: c.inBag !== false,
        carryManual: typeof c.carryManual === "number" ? c.carryManual : undefined,
        totalManual: typeof c.totalManual === "number" ? c.totalManual : undefined,
        source: c.source === "estimate" || c.source === "tracked" ? c.source : "manual",
      })
    );
  }
  return clubs;
}
