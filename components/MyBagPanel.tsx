"use client";

import { useState } from "react";
import type { Club } from "@/lib/types";
import { BAG_LIMIT, bagOverLimit, clubsInBag, makeClub } from "@/lib/bag";

interface MyBagPanelProps {
  bag: Club[];
  onChange: (bag: Club[]) => void;
}

export function MyBagPanel({ bag, onChange }: MyBagPanelProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const inBag = clubsInBag(bag).length;

  const update = (id: string, patch: Partial<Club>) => {
    onChange(bag.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const addClub = () => {
    onChange([...bag, makeClub({ label: "New club", type: "iron", inBag: true })]);
  };

  return (
    <section className="mb-8" data-control="my-bag">
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-xl font-semibold">My Bag</h2>
        <button type="button" onClick={addClub} className="text-sm text-og-accent-text hover:underline" data-control="bag-add">
          + Add club
        </button>
      </div>
      <div className="golf-card rounded-3xl p-4 space-y-2">
        <p className="text-sm text-og-muted">
          Typical carry is in yards. Club hints are a suggestion and add a Quito altitude estimate. Wind is not included.
        </p>
        {bagOverLimit(bag) && (
          <div className="text-sm text-og-danger" data-control="bag-limit-warning">
            {inBag} clubs in the bag. The Rules allow 14.
          </div>
        )}
        <div className="text-xs text-og-muted">{inBag} / {BAG_LIMIT} in bag</div>
        {bag.map((club) => {
          const open = openId === club.id;
          return (
            <div key={club.id} className="rounded-2xl border border-og-border p-3" data-control="bag-club" data-club-id={club.id}>
              <button
                type="button"
                onClick={() => setOpenId(open ? null : club.id)}
                className="w-full flex items-center justify-between gap-2 text-left"
                data-control="bag-club-toggle"
              >
                <span className="font-semibold truncate">{club.label}</span>
                <span className="text-xs text-og-muted tabular-nums">
                  {club.loft != null ? `${club.loft}°` : "—"}
                  {club.carryManual != null ? ` · ${club.carryManual} yd` : ""}
                </span>
              </button>
              {open && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className="col-span-2 text-xs text-og-muted">
                    Name
                    <input
                      value={club.label}
                      onChange={(e) => update(club.id, { label: e.target.value })}
                      data-control="bag-club-name"
                      className="golf-input mt-1 w-full rounded-xl px-3 py-2"
                    />
                  </label>
                  <label className="text-xs text-og-muted">
                    Loft
                    <input
                      type="number"
                      inputMode="decimal"
                      value={club.loft ?? ""}
                      onChange={(e) =>
                        update(club.id, { loft: e.target.value === "" ? undefined : Number(e.target.value) })
                      }
                      data-control="bag-club-loft"
                      className="golf-input mt-1 w-full rounded-xl px-3 py-2"
                    />
                  </label>
                  <label className="text-xs text-og-muted">
                    Carry (yd)
                    <input
                      type="number"
                      inputMode="numeric"
                      value={club.carryManual ?? ""}
                      onChange={(e) =>
                        update(club.id, {
                          carryManual: e.target.value === "" ? undefined : Number(e.target.value),
                          source: "manual",
                        })
                      }
                      data-control="bag-club-carry"
                      className="golf-input mt-1 w-full rounded-xl px-3 py-2"
                    />
                  </label>
                  <label className="col-span-2 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={club.inBag !== false}
                      onChange={(e) => update(club.id, { inBag: e.target.checked })}
                    />
                    In bag
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
