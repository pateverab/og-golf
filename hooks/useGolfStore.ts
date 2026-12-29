"use client";

import { useEffect, useState } from "react";
import type { ActiveRound, Course, Player, Round } from "@/lib/types";
import {
  getCourses,
  saveCourses,
  getPlayers,
  savePlayers,
  getRounds,
  saveRounds,
  getActiveRound,
  saveActiveRound,
  clearActiveRound,
  trackStorageWrite,
  hasStorageFailures,
  type StoredActiveRound,
  type StorageArea,
  type StorageFailures,
} from "@/lib/storage";

import { migrateCourses } from "@/lib/tees";
import { snapshotPreWhsBackup } from "@/lib/backup";

/**
 * Owns OG Golf domain data + localStorage hydrate/persist.
 * UI chrome (tabs, modals, install CTA) lives in useGolfApp and the screen components.
 */
export function useGolfStore() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [activeRound, setActiveRound] = useState<ActiveRound | null>(null);
  const [currentHole, setCurrentHole] = useState(1);
  const [storageHydrated, setStorageHydrated] = useState(false);
  /** True after hydrate if an active round was restored (page can switch tab). */
  const [restoredActiveRound, setRestoredActiveRound] = useState(false);
  /** Round kept but parked on Home ("Save and continue later"). Persisted. */
  const [roundPaused, setRoundPaused] = useState(false);
  const [storageFailures, setStorageFailures] = useState<StorageFailures>({});

  const recordWrite = (area: StorageArea, ok: boolean): boolean => {
    setStorageFailures((prev) => trackStorageWrite(prev, area, ok));
    return ok;
  };

  useEffect(() => {
    // Seed tees + stroke indexes onto known courses (idempotent; pars and
    // rounds untouched). The persist effect below writes the result back.
    const storedCourses = getCourses();
    const storedPlayers = getPlayers();
    const storedRounds = getRounds();
    // One-time safety copy BEFORE migration/recalculation can write anything.
    snapshotPreWhsBackup(storedCourses, storedPlayers, storedRounds, getActiveRound());
    setCourses(migrateCourses(storedCourses).courses);
    setPlayers(storedPlayers);
    setRounds(storedRounds);

    const stored = getActiveRound();
    if (stored?.round) {
      setActiveRound(stored.round);
      setCurrentHole(stored.currentHole || stored.round.startingHole || 1);
      setRoundPaused(stored.paused === true);
      setRestoredActiveRound(true);
    }

    setStorageHydrated(true);
  }, []);

  useEffect(() => {
    if (!storageHydrated) return;
    recordWrite("courses", saveCourses(courses));
  }, [courses, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    recordWrite("players", savePlayers(players));
  }, [players, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    recordWrite("rounds", saveRounds(rounds));
  }, [rounds, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    if (activeRound) {
      recordWrite(
        "activeRound",
        saveActiveRound(
          roundPaused ? { round: activeRound, currentHole, paused: true } : { round: activeRound, currentHole }
        )
      );
    } else {
      recordWrite("activeRound", clearActiveRound());
    }
  }, [activeRound, currentHole, roundPaused, storageHydrated]);

  // A cleared round can never stay "paused".
  useEffect(() => {
    if (!activeRound && roundPaused) setRoundPaused(false);
  }, [activeRound, roundPaused]);

  useEffect(() => {
    if (!activeRound) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [activeRound]);

  return {
    courses,
    setCourses,
    players,
    setPlayers,
    rounds,
    setRounds,
    activeRound,
    setActiveRound,
    currentHole,
    setCurrentHole,
    storageHydrated,
    restoredActiveRound,
    roundPaused,
    setRoundPaused,
    clearActiveRound,
    storageSaveFailed: hasStorageFailures(storageFailures),
    persistPausedRound: (data: StoredActiveRound): boolean =>
      recordWrite("activeRound", saveActiveRound({ ...data, paused: true })),
  };
}
