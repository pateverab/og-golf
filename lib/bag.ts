import type { Club, Player } from "./types";
import { generateId } from "./utils";
import { playsLikeYards } from "./altitude";

export const BAG_LIMIT = 14;

type SeedClub = Omit<Club, "id">;

/** Patricio's 13-club bag. Hybrid and iron lofts stay blank until he edits them. */
export const PATRICIO_BAG_SEED: SeedClub[] = [
  { type: "driver", label: "Callaway Elyte Max Fast 12°", loft: 12, brand: "Callaway", model: "Elyte Max Fast", inBag: true, source: "manual" },
  { type: "wood", label: "Callaway XR 3W 16.5°", loft: 16.5, brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "hybrid", label: "XR 4H", brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "hybrid", label: "XR 5H", brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "iron", label: "XR 6 iron", brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "iron", label: "XR 7 iron", brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "iron", label: "XR 8 iron", brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "iron", label: "XR 9 iron", brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "wedge", label: "XR PW 44°", loft: 44, brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "wedge", label: "50° Callaway XR (A)", loft: 50, brand: "Callaway", model: "XR", inBag: true, source: "manual" },
  { type: "wedge", label: "50° Ping", loft: 50, brand: "Ping", inBag: true, source: "manual" },
  { type: "wedge", label: "SW 55°", loft: 55, inBag: true, source: "manual" },
  { type: "putter", label: "Odyssey DFX putter", brand: "Odyssey", model: "DFX", inBag: true, source: "manual" },
];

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
