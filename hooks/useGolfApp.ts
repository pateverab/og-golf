"use client";

import React, { useEffect, useState } from "react";
import { useGolfStore } from "@/hooks/useGolfStore";
import {
  withUpdatedHoleScore,
  withClearedHoleScore,
  withRecordedLiveStroke,
  withUndoLastLiveStroke,
  withHoleOut,
  withClearedLiveStrokesForHole,
  withClearedShotLogForHole,
  withRestartedRound,
  withoutIncompleteDraft,
} from "@/lib/activeRound";
import {
  Course,
  Player,
  ActiveRound,
  HoleScore,
  NineSide,
  RoundLength,
  Lie,
  TeeGender,
  ScoringMode,
  FastHoleDraft,
  Club,
} from "@/lib/types";
import {
  commitFastDraft,
  defaultFastDraft,
  getFastDraft,
  pickedUpScore,
  scoringModeOf,
  unknownManualDetail,
  withCommittedFastDrafts,
  withFastDraft,
  withHoleDetail,
  withoutHoleDetail,
} from "@/lib/scoring";
import { readStoredScoringMode, writeStoredScoringMode } from "@/lib/settings";
import { clearActiveRound as clearStoredActiveRound } from "@/lib/storage";
import { clearCartLock } from "@/lib/cartLock";
import {
  withRecalculatedIndexes,
  recalculateAllHandicaps,
  getDefaultRoundConfig,
  getHolesInPlay,
  getRoundFormatLabel,
  normalizeRoundConfig,
} from "@/lib/calculations";
import { generateId } from "@/lib/utils";
import { useScreenWakeLock } from "@/hooks/useScreenWakeLock";
import { canAddStroke } from "@/lib/lies";
import { MULTIPLAYER_ENABLED } from "@/lib/features";
import { computeWhsForPlayer } from "@/lib/whs";
import {
  courseForActiveRound,
  finishRoundMissingAlert,
  firstUnscoredHoleForResume,
  holeParFor,
  isActiveRoundFullyScored as readFullyScored,
  missingFinishScoreLines,
  resumedActiveRoundFromHistory,
  applyFinishedRoundEdits,
  savedRoundFromActive,
  startCourseNeedsTee as courseNeedsTee,
  strokesThisHoleForRound,
  canSavePartialRound,
} from "@/lib/roundFlow";
import {
  buildBackup,
  markPreWhsBackupDone,
  preWhsBackupPending,
  preserveActiveCourse,
  preserveActivePlayers,
  readPreWhsBackup,
  resolveImportedActiveRound,
  saveJsonFile,
  withActiveRound,
} from "@/lib/backup";
import {
  migrateCourses,
  pickInitialTee,
  readLastTees,
  snapshotTee,
  teeRatingFor,
  writeLastTee,
} from "@/lib/tees";
import {
  createSinglePlayerRound,
  readStoredMeId,
  requiredPlayerIds,
  resolveMePlayerId,
  writeStoredMeId,
} from "@/lib/me";
import { migrateMeBagCarriesOnce, seedBagIfNeeded } from "@/lib/bag";
import { seedCourseMapIfNeeded } from "@/lib/courseMap";
import {
  getTestDataSuccessMessage,
  hasTestDataLoaded,
  mergeTestData,
} from "@/lib/testData";

/** Owns round-flow state, handlers, and UI chrome previously in app/page.tsx. */
export function useGolfApp() {
  const {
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
    storageSaveFailed,
    persistPausedRound,
  } = useGolfStore();

  const [savedToast, setSavedToast] = useState(false);
  useEffect(() => {
    if (!savedToast) return;
    const timer = window.setTimeout(() => setSavedToast(false), 4000);
    return () => window.clearTimeout(timer);
  }, [savedToast]);

  // UI state
  const [activeTab, setActiveTab] = useState<"home" | "rounds" | "stats">("home");
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [isPlayerModalOpen, setIsPlayerModalOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [mapSetupCourseId, setMapSetupCourseId] = useState<string | null>(null);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [isStartRoundModalOpen, setIsStartRoundModalOpen] = useState(false);
  /** playerIds showing manual +/- instead of live clicker for current hole */
  const [manualScorePlayers, setManualScorePlayers] = useState<string[]>([]);
  /** Quit modal opened from the Home resume banner (the hole screen has its own). */
  const [homeQuitOpen, setHomeQuitOpen] = useState(false);

  useEffect(() => {
    setManualScorePlayers([]);
  }, [currentHole]);

  const [selectedCourseForStart, setSelectedCourseForStart] = useState<string>("");
  const [teeIdForStart, setTeeIdForStart] = useState<string | null>(null);
  const [teeGenderForStart, setTeeGenderForStart] = useState<TeeGender>("men");
  const [selectedPlayersForStart, setSelectedPlayersForStart] = useState<string[]>([]);
  const [roundLengthForStart, setRoundLengthForStart] = useState<RoundLength>(18);
  const [nineSideForStart, setNineSideForStart] = useState<NineSide>("front");
  const [startingHoleForStart, setStartingHoleForStart] = useState<1 | 10>(1);
  const [scoringModeForStart, setScoringModeForStart] = useState<ScoringMode>("fast");
  const [recapRoundId, setRecapRoundId] = useState<string | null>(null);
  useEffect(() => {
    if (!storageHydrated) return;
    setScoringModeForStart(readStoredScoringMode());
  }, [storageHydrated]);
  // ==================== ME (single-player mode) ====================
  // One "Me" profile plays every new round. Resolved once after storage
  // hydrates (stored id → player named Patricio → most rounds → first player)
  // and re-resolved if Me disappears (e.g. a backup import replaced players).
  const [meId, setMeId] = useState<string | null>(null);
  useEffect(() => {
    if (!storageHydrated) return;
    const resolved = resolveMePlayerId(players, rounds, meId ?? readStoredMeId());
    if (resolved !== meId) setMeId(resolved);
    writeStoredMeId(resolved);
  }, [storageHydrated, players, rounds, meId]);
  const me = players.find((p) => p.id === meId) ?? null;
  useEffect(() => {
    if (!storageHydrated || !meId) return;
    setPlayers((prev) => migrateMeBagCarriesOnce(seedBagIfNeeded(prev, meId), meId));
  }, [storageHydrated, meId, setPlayers]);
  const singlePlayer = !MULTIPLAYER_ENABLED;
  const myWhs = React.useMemo(
    () => (meId ? computeWhsForPlayer(meId, rounds, courses) : null),
    [meId, rounds, courses]
  );

  // One-time "download the pre-update backup" prompt (see lib/backup.ts).
  const [backupPromptOpen, setBackupPromptOpen] = useState(false);
  useEffect(() => {
    if (storageHydrated) setBackupPromptOpen(preWhsBackupPending());
  }, [storageHydrated]);
  const downloadPreWhsBackup = async () => {
    const backup = readPreWhsBackup();
    if (!backup) return;
    const result = await saveJsonFile(`og-golf-backup-before-whs-${new Date().toISOString().slice(0, 10)}.json`, backup);
    if (result !== "cancelled") {
      markPreWhsBackupDone();
      setBackupPromptOpen(false);
    }
  };
  const dismissPreWhsBackup = () => {
    markPreWhsBackupDone();
    setBackupPromptOpen(false);
  };

  // Keep every player's index in step with rounds/courses: covers finishing,
  // editing and deleting rounds, course edits and backup imports. A no-op
  // (same array) when nothing changed, so it can't loop.
  useEffect(() => {
    if (!storageHydrated) return;
    setPlayers((prev) => recalculateAllHandicaps(prev, rounds, courses));
  }, [storageHydrated, rounds, courses, setPlayers]);

  // Past round detail
  const [viewingRoundId, setViewingRoundId] = useState<string | null>(null);

  // Player detail modal in round view
  const [playerDetailModal, setPlayerDetailModal] = useState<{ playerId: string; roundId: string } | null>(null);
  const [showInstallButton, setShowInstallButton] = useState(false);

  // If hydrate restored an in-progress round, land on the rounds tab once.
  useEffect(() => {
    // After an explicit "Save and continue later" the app opens on Home with the
    // resume banner; a plain mid-round relaunch goes straight back to the hole.
    if (restoredActiveRound) {
      setActiveTab(roundPaused ? "home" : "rounds");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoredActiveRound]);

  // Keep the resume banner in view: after "Save and continue later" (or a
  // relaunch into a saved round) Home starts at the top, and the browser's
  // reload scroll restoration can't push the banner off-screen.
  useEffect(() => {
    if (!roundPaused || typeof window === "undefined") return;
    const hasRestoration = "scrollRestoration" in window.history;
    if (hasRestoration) window.history.scrollRestoration = "manual";
    const toTop = () => window.scrollTo(0, 0);
    toTop();
    const timers = [window.setTimeout(toTop, 100), window.setTimeout(toTop, 350)];
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      if (hasRestoration) window.history.scrollRestoration = "auto";
    };
  }, [roundPaused]);

  useEffect(() => {
    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      nav.standalone === true;
    const isIOS =
      /iPad|iPhone|iPod/.test(nav.userAgent) ||
      (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
    setShowInstallButton(isIOS && !isStandalone);
  }, []);

  // ==================== COURSES ====================
  const openAddCourseModal = () => {
    setEditingCourseId(null);
    setIsCourseModalOpen(true);
  };

  const openEditCourseModal = (courseId: string) => {
    setEditingCourseId(courseId);
    setIsCourseModalOpen(true);
  };

  const closeCourseModal = () => {
    setIsCourseModalOpen(false);
    setEditingCourseId(null);
  };

  const handleSaveCourse = (courseData: Omit<Course, "id" | "createdAt">) => {
    if (editingCourseId) {
      setCourses((prev) =>
        prev.map((c) => (c.id === editingCourseId ? seedCourseMapIfNeeded({ ...c, ...courseData }) : c))
      );
    } else {
      const newCourse: Course = seedCourseMapIfNeeded({
        ...courseData,
        id: generateId(),
        createdAt: new Date().toISOString(),
      });
      setCourses((prev) => [...prev, newCourse]);
    }
    closeCourseModal();
  };

  const handleDeleteCourse = (courseId: string) => {
    if (!confirm("Delete this course? Existing rounds will keep a reference.")) return;
    setCourses((prev) => prev.filter((c) => c.id !== courseId));
  };

  const openHoleMapSetup = (courseId: string) => setMapSetupCourseId(courseId);
  const closeHoleMapSetup = () => setMapSetupCourseId(null);
  const handleSaveHoleMap = (course: Course) => {
    setCourses((prev) => prev.map((c) => (c.id === course.id ? { ...c, ...course } : c)));
    setMapSetupCourseId(null);
  };

  const handleAutosaveHoleMap = (course: Course) => {
    setCourses((prev) => prev.map((c) => (c.id === course.id ? { ...c, ...course } : c)));
  };

  const handleSaveBag = (bag: Club[]) => {
    if (!meId) return;
    setPlayers((prev) =>
      prev.map((p) => (p.id === meId ? { ...p, bag, updatedAt: new Date().toISOString() } : p))
    );
  };

  // ==================== PLAYERS ====================
  const openAddPlayerModal = () => {
    setEditingPlayerId(null);
    setIsPlayerModalOpen(true);
  };

  const openEditPlayerModal = (playerId: string) => {
    setEditingPlayerId(playerId);
    setIsPlayerModalOpen(true);
  };

  const closePlayerModal = () => {
    setIsPlayerModalOpen(false);
    setEditingPlayerId(null);
  };

  const handleSavePlayer = (
    name: string,
    nickname: string,
    startingHandicap: number,
    gender: TeeGender = "men"
  ) => {
    if (editingPlayerId) {
      setPlayers((prev) =>
        prev.map((p) => {
          if (p.id !== editingPlayerId) return p;
          const edited: Player = {
            ...p,
            name,
            nickname: nickname || undefined,
            startingHandicap,
            gender,
            updatedAt: new Date().toISOString(),
          };
          // WHS Index if 3+ tee'd rounds, else the legacy OG value (both stored).
          return withRecalculatedIndexes(edited, rounds, courses);
        })
      );
    } else {
      const newPlayer: Player = {
        id: generateId(),
        name,
        nickname: nickname || undefined,
        handicap: startingHandicap,
        startingHandicap,
        gender,
        updatedAt: new Date().toISOString(),
      };
      setPlayers((prev) => [...prev, newPlayer]);
    }
    closePlayerModal();
  };

  const handleDeletePlayer = (playerId: string) => {
    if (!confirm("Delete this player? Their past rounds will remain.")) return;
    setPlayers((prev) => prev.filter((p) => p.id !== playerId));
  };

  // ==================== START NEW ROUND ====================
  const openStartRoundModal = () => {
    setSelectedCourseForStart("");
    setTeeIdForStart(null);
    setSelectedPlayersForStart([]);
    setRoundLengthForStart(18);
    setNineSideForStart("front");
    setStartingHoleForStart(1);
    setScoringModeForStart(readStoredScoringMode());
    setIsStartRoundModalOpen(true);
  };

  const setScoringModeForStartRound = (mode: ScoringMode) => {
    setScoringModeForStart(mode);
    writeStoredScoringMode(mode);
  };

  const selectCourseForStart = (courseId: string) => {
    const course = courses.find((c) => c.id === courseId);
    if (!course) return;

    const defaults = getDefaultRoundConfig(course);
    setSelectedCourseForStart(courseId);
    // Tee: last one used on this course, else the first rated for my gender.
    const last = readLastTees();
    const gender = last[courseId]?.gender ?? me?.gender ?? "men";
    setTeeGenderForStart(gender);
    setTeeIdForStart(pickInitialTee(course, gender, last));
    setRoundLengthForStart(defaults.roundLength);
    setNineSideForStart(defaults.nineSide);
    setStartingHoleForStart(defaults.startingHole);
  };

  const setTeeGenderForStartRound = (gender: TeeGender) => {
    setTeeGenderForStart(gender);
    const course = courses.find((c) => c.id === selectedCourseForStart);
    if (!course) return;
    const current = course.tees?.find((t) => t.id === teeIdForStart);
    if (!current || !teeRatingFor(current, gender)) {
      setTeeIdForStart(pickInitialTee(course, gender, readLastTees()));
    }
  };

  /** Tee snapshot for the round being started (undefined = legacy, no tee). */
  const teeSnapshotForStart = (course: Course) => {
    if (!teeIdForStart) return undefined;
    const snap = snapshotTee(course, teeIdForStart, teeGenderForStart);
    if (!snap) return undefined;
    writeLastTee(course.id, snap.teeId, snap.gender);
    // The index shown at round start drives strokes received on the hole screen.
    return me ? { ...snap, indexAtStart: me.handicap } : snap;
  };
  const startCourseNeedsTee = courseNeedsTee(courses, selectedCourseForStart, teeGenderForStart);

  const setNineSideForStartRound = (side: NineSide) => {
    setNineSideForStart(side);
    setStartingHoleForStart(side === "back" ? 10 : 1);
  };

  const togglePlayerForRound = (playerId: string) => {
    setSelectedPlayersForStart((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  };

  const startRound = () => {
    if (singlePlayer) {
      const course = courses.find((c) => c.id === selectedCourseForStart);
      if (!course || !meId) return;
      const { round, firstHole } = createSinglePlayerRound(
        course,
        meId,
        { roundLength: roundLengthForStart, nineSide: nineSideForStart, startingHole: startingHoleForStart },
        { id: generateId(), scoringMode: scoringModeForStart }
      );
      const tee = teeSnapshotForStart(course);
      setActiveRound(tee ? { ...round, tee } : round);
      setRoundPaused(false);
      setCurrentHole(firstHole);
      setIsStartRoundModalOpen(false);
      setActiveTab("rounds");
      return;
    }
    if (!selectedCourseForStart || selectedPlayersForStart.length === 0) return;

    const course = courses.find((c) => c.id === selectedCourseForStart)!;
    const initialScores: Record<string, HoleScore[]> = {};

    selectedPlayersForStart.forEach((pid) => {
      initialScores[pid] = [];
    });

    const roundConfig = normalizeRoundConfig(course, {
      roundLength: roundLengthForStart,
      nineSide: nineSideForStart,
      startingHole: startingHoleForStart,
    });
    const holesInPlay = getHolesInPlay(course, roundConfig);

    const newActiveRound: ActiveRound = {
      id: generateId(),
      courseId: selectedCourseForStart,
      playerIds: selectedPlayersForStart,
      scores: initialScores,
      startTime: new Date().toISOString(),
      roundLength: roundConfig.roundLength,
      nineSide: roundConfig.nineSide,
      startingHole: roundConfig.startingHole,
      scoringMode: scoringModeForStart,
    };
    const tee = teeSnapshotForStart(course);
    if (tee) newActiveRound.tee = tee;

    setActiveRound(newActiveRound);
    setRoundPaused(false);
    setCurrentHole(holesInPlay[0] ?? 1);
    setIsStartRoundModalOpen(false);
    setActiveTab("rounds"); // Switch to rounds view
  };

  // ==================== SCORE ENTRY ====================
  const getCurrentCourse = () => courseForActiveRound(courses, activeRound);

  /** Manual / committed score write — also clears any mid-hole live taps for that hole. */
  const updateScore = (playerId: string, holeNumber: number, newScore: number) => {
    if (!activeRound) return;
    setActiveRound((prev) => {
      if (!prev) return prev;
      const scored = withUpdatedHoleScore(prev, playerId, holeNumber, newScore);
      const cleared = withClearedLiveStrokesForHole(scored, playerId, holeNumber);
      const withoutLog = withClearedShotLogForHole(cleared, playerId, holeNumber);
      return withHoleDetail(withoutLog, playerId, unknownManualDetail(holeNumber));
    });
  };

  const clearScore = (playerId: string, holeNumber: number) => {
    if (!activeRound) return;
    setActiveRound((prev) => {
      if (!prev) return prev;
      const cleared = withClearedHoleScore(prev, playerId, holeNumber);
      const noLive = withClearedLiveStrokesForHole(cleared, playerId, holeNumber);
      const noLog = withClearedShotLogForHole(noLive, playerId, holeNumber);
      return withoutHoleDetail(noLog, playerId, holeNumber);
    });
  };

  const updateFastDraft = (playerId: string, holeNumber: number, draft: FastHoleDraft) => {
    setActiveRound((prev) => (prev ? withFastDraft(prev, playerId, holeNumber, draft) : prev));
  };

  const commitFastHole = (playerId: string, holeNumber: number): boolean => {
    if (!activeRound) return false;
    const course = courses.find((c) => c.id === activeRound.courseId);
    const par = course ? holeParFor(course, holeNumber) : 4;
    let committed = false;
    setActiveRound((prev) => {
      if (!prev) return prev;
      const draft = getFastDraft(prev, playerId, holeNumber) ?? defaultFastDraft(par);
      const strokes = course
        ? strokesThisHoleForRound({
            activeRound: prev,
            course,
            currentHole: holeNumber,
            meId,
            rounds,
            courses,
          })
        : null;
      const ready = draft.pickedUp
        ? { ...draft, score: pickedUpScore(par, strokes) }
        : draft.score == null
          ? defaultFastDraft(par)
          : draft;
      const result = commitFastDraft(ready, holeNumber, par);
      if (!result) return prev;
      committed = true;
      const scored = withUpdatedHoleScore(prev, playerId, holeNumber, result.score);
      const detailed = withHoleDetail(scored, playerId, result.detail);
      return withFastDraft(detailed, playerId, holeNumber, null);
    });
    return committed;
  };


  const adjustScore = (playerId: string, holeNumber: number, delta: number) => {
    if (!activeRound) return;

    // Use the actual par for this hole as the starting point when no score exists yet.
    // This fixes the bug where Par 3 holes would start at 4 and +1 would jump to 5.
    const course = courses.find((c) => c.id === activeRound.courseId);
    const holePar = course ? holeParFor(course, holeNumber) : 4;

    const current = activeRound.scores[playerId]?.find((s) => s.holeNumber === holeNumber)?.score ?? holePar;
    updateScore(playerId, holeNumber, current + delta);
  };

  const incrementLiveStroke = (playerId: string, holeNumber: number, lie?: Lie) => {
    // +1 Stroke always carries a lie (Penalty / Undo / Hole Out never need one).
    if (!canAddStroke(lie)) return;
    setActiveRound((prev) =>
      prev ? withRecordedLiveStroke(prev, playerId, holeNumber, { lie }) : prev
    );
  };

  const decrementLiveStroke = (playerId: string, holeNumber: number) => {
    setActiveRound((prev) =>
      prev ? withUndoLastLiveStroke(prev, playerId, holeNumber) : prev
    );
  };

  const penaltyLiveStroke = (playerId: string, holeNumber: number, lie?: Lie) => {
    setActiveRound((prev) =>
      prev
        ? withRecordedLiveStroke(prev, playerId, holeNumber, {
            lie,
            penalty: true,
          })
        : prev
    );
  };

  /** Commit live taps → HoleScore; advance when every required player (just Me
   *  in single-player mode) has this hole scored. */
  const holeOutLiveStroke = (playerId: string, holeNumber: number) => {
    setActiveRound((prev) => {
      if (!prev) return prev;
      const next = withHoleOut(prev, playerId, holeNumber);
      const course = courses.find((c) => c.id === next.courseId);
      if (course) {
        const holes = getHolesInPlay(course, next);
        const allScored = requiredPlayerIds(next, meId, MULTIPLAYER_ENABLED).every((pid) =>
          (next.scores[pid] || []).some((s) => s.holeNumber === holeNumber)
        );
        if (allScored) {
          const idx = holes.indexOf(holeNumber);
          if (idx >= 0 && idx < holes.length - 1) {
            // Schedule hole advance outside this updater to avoid nested setState quirks.
            queueMicrotask(() => setCurrentHole(holes[idx + 1]));
          }
        }
      }
      return next;
    });
  };

  const setScoreToPar = (playerId: string, holeNumber: number, par: number) => {
    updateScore(playerId, holeNumber, par);
  };

  const isActiveRoundFullyScored = (): boolean =>
    readFullyScored({
      activeRound,
      course: getCurrentCourse(),
      singlePlayer,
      meId,
    });


  // Save current active round (can be partial). Upserts by ActiveRound.id so
  // "Save & Continue Later" updates one draft instead of spawning duplicates.
  const saveActiveRound = (markComplete: boolean) => {
    if (!activeRound) return;

    const course = getCurrentCourse();
    if (!course) return;

    const roundToSave =
      scoringModeOf(activeRound) === "fast" ? withCommittedFastDrafts(activeRound, course) : activeRound;

    // Gate Finish: do not mark completed (or count toward OG index) unless all holes are scored
    if (markComplete && !readFullyScored({
      activeRound: roundToSave,
      course,
      singlePlayer,
      meId,
    })) {
      const missing = missingFinishScoreLines({
        activeRound: roundToSave,
        course,
        players,
        meId,
        multiplayerEnabled: MULTIPLAYER_ENABLED,
      });
      alert(finishRoundMissingAlert(singlePlayer, missing));
      return;
    }

    const existing = rounds.find((r) => r.id === roundToSave.id);
    const savedRound = savedRoundFromActive(roundToSave, existing, markComplete, course);

    const updatedRounds = existing
      ? rounds.map((r) => (r.id === savedRound.id ? savedRound : r))
      : [...rounds, savedRound];
    setRounds(updatedRounds);

    // If completing the round, recalculate OG index (preserves starting HCP for players with 0 qualifying rounds)
    if (markComplete) {
      const updatedPlayers = recalculateAllHandicaps(players, updatedRounds, courses);
      setPlayers(updatedPlayers);
    }

    // Clear active round (also clears golf_active_round via persist effect)
    setActiveRound(null);
    setCurrentHole(1);
    clearStoredActiveRound();
    clearCartLock();
    if (markComplete) {
      setRecapRoundId(savedRound.id);
    }
    setActiveTab("home");
  };

  /** Finish now: save holes already played as a partial round. Needs ≥1 scored hole. */
  const savePartialRound = () => {
    if (!activeRound) return;
    const course = getCurrentCourse();
    if (!course) return;
    if (
      !canSavePartialRound({
        activeRound,
        course,
        singlePlayer,
        meId,
      })
    ) {
      return;
    }

    const existing = rounds.find((r) => r.id === activeRound.id);
    const savedRound = savedRoundFromActive(activeRound, existing, false, course, {
      partial: true,
      endedAtHole: currentHole,
    });

    const updatedRounds = existing
      ? rounds.map((r) => (r.id === savedRound.id ? savedRound : r))
      : [...rounds, savedRound];
    setRounds(updatedRounds);

    setActiveRound(null);
    setCurrentHole(1);
    setRoundPaused(false);
    setHomeQuitOpen(false);
    setManualScorePlayers([]);
    clearStoredActiveRound();
    clearCartLock();
    setViewingRoundId(savedRound.id);
    setActiveTab("rounds");
  };

  // ==================== QUIT (hole screen / resume banner) ====================
  /** Save and continue later: keep the ActiveRound (not completed, nothing added
   *  to history or stats) and park it on Home behind the resume banner. */
  const pauseActiveRound = () => {
    if (!activeRound) return;
    const ok = persistPausedRound({ round: activeRound, currentHole });
    setSavedToast(ok);
    setRoundPaused(true);
    setManualScorePlayers([]);
    setActiveTab("home");
  };

  const resumePausedRound = () => {
    setSavedToast(false);
    setHomeQuitOpen(false);
    setRoundPaused(false);
  };

  /** Start this round again (confirmed in the Quit modal). Same id — see withRestartedRound. */
  const restartActiveRound = () => {
    if (!activeRound) return;
    const course = getCurrentCourse();
    if (!course) return;
    const restarted = withRestartedRound(activeRound, course);
    clearCartLock();
    // An older incomplete draft of this round (same id) would still hold the
    // wiped scores; drop it so history can't resurrect them.
    const roundId = activeRound.id;
    setRounds((prev) => withoutIncompleteDraft(prev, roundId));
    setActiveRound(restarted.round);
    setCurrentHole(restarted.currentHole);
    setManualScorePlayers([]);
    setHomeQuitOpen(false);
    setRoundPaused(false);
  };

  /** Quit and delete (confirmed in the Quit modal): no active round, no draft, no banner. */
  const deleteActiveRound = () => {
    if (!activeRound) return;
    const roundId = activeRound.id;
    setRounds((prev) => withoutIncompleteDraft(prev, roundId));
    setActiveRound(null);
    setCurrentHole(1);
    setRoundPaused(false);
    setManualScorePlayers([]);
    setHomeQuitOpen(false);
    clearStoredActiveRound();
    clearCartLock();
    setActiveTab("home");
  };

  // Resume an incomplete history round into the live scorer (same Round id)
  const saveFinishedRoundEdits = (
    roundId: string,
    playerId: string,
    edits: Array<{ holeNumber: number; score: number; detail: import("@/lib/types").HoleDetail }>
  ) => {
    const round = rounds.find((r) => r.id === roundId);
    if (!round || (!round.completed && !round.partial)) return;
    const updated = applyFinishedRoundEdits(round, playerId, edits);
    const updatedRounds = rounds.map((r) => (r.id === roundId ? updated : r));
    setRounds(updatedRounds);
    setPlayers(recalculateAllHandicaps(players, updatedRounds, courses));
  };

  const resumeIncompleteRound = (roundId: string) => {
    if (activeRound) {
      if (activeRound.id === roundId) {
        resumePausedRound();
        setViewingRoundId(null);
        return;
      }
      alert("Resume or quit the round in progress before resuming another.");
      return;
    }

    const round = rounds.find((r) => r.id === roundId);
    // Completed and partial rounds are view-only. Resume is only for a paused / unfinished round.
    if (!round || round.completed || round.partial) return;

    const course = courses.find((c) => c.id === round.courseId);
    if (!course) {
      alert("Course for this round is missing.");
      return;
    }

    const resumed = resumedActiveRoundFromHistory(round, course);
    const firstUnscored = firstUnscoredHoleForResume({
      course,
      resumed,
      meId,
      multiplayerEnabled: MULTIPLAYER_ENABLED,
    });

    setActiveRound(resumed);
    setCurrentHole(firstUnscored);
    setViewingRoundId(null);
    setActiveTab("rounds");
  };

  // ==================== VIEW PAST ROUND ====================
  const viewingRound = rounds.find((r) => r.id === viewingRoundId);
  const viewingCourse = viewingRound ? courses.find((c) => c.id === viewingRound.courseId) : null;

  // ==================== BACKUP & RESTORE ====================
  const exportBackup = () => {
    const backup = withActiveRound(
      buildBackup(courses, players, rounds),
      activeRound
        ? roundPaused
          ? { round: activeRound, currentHole, paused: true }
          : { round: activeRound, currentHole }
        : null
    );

    const dataStr = JSON.stringify(backup, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const exportFileDefaultName = `og-golf-backup-${new Date().toISOString().slice(0,10)}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const handleLoadTestData = () => {
    if (activeRound) return;

    if (hasTestDataLoaded(players)) {
      alert("Test data is already loaded.");
      return;
    }

    const result = mergeTestData(courses, players, rounds);
    if (!result.added) return;

    setCourses(result.courses);
    setPlayers(result.players);
    setRounds(result.rounds);
    alert(`✅ ${getTestDataSuccessMessage()}`);
  };

  const backupNow = async () => {
    try {
      const backup = withActiveRound(
        buildBackup(courses, players, rounds),
        activeRound
          ? { round: activeRound, currentHole, ...(roundPaused ? { paused: true } : {}) }
          : null
      );
      await saveJsonFile("og-golf-backup-" + new Date().toISOString().slice(0, 10) + ".json", backup);
    } catch {
      alert("Could not export the backup. Please try again.");
    }
  };

  const importBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const backup = JSON.parse(event.target?.result as string);

        const confirmed = window.confirm(
          "Importing this backup will replace your current courses, players, and rounds. Continue?"
        );
        if (!confirmed) {
          e.target.value = "";
          return;
        }

        // Validate the in-progress round before applying any part of the import.
        const currentActive = activeRound
          ? { round: activeRound, currentHole, ...(roundPaused ? { paused: true } : {}) }
          : null;
        const importedCourses = backup.courses
          ? preserveActiveCourse(migrateCourses(backup.courses).courses, courses, activeRound)
          : null;
        const decision = resolveImportedActiveRound(
          backup.activeRound,
          currentActive,
          importedCourses ?? courses
        );
        const importedPlayers = backup.players
          ? preserveActivePlayers(backup.players, players, activeRound)
          : null;

        // Old backups have no tees / stroke indexes: seed known courses the same way as on load.
        if (importedCourses) setCourses(importedCourses);
        if (importedPlayers) setPlayers(seedBagIfNeeded(importedPlayers, meId));
        if (backup.rounds) setRounds(backup.rounds);
        let restoreSaved = true;
        if (decision.restore) {
          restoreSaved = persistPausedRound(decision.restore);
          clearCartLock();
          setActiveRound(decision.restore.round);
          setCurrentHole(decision.restore.currentHole);
          setRoundPaused(true);
          setManualScorePlayers([]);
          setViewingRoundId(null);
          setActiveTab("home");
        }

        if (!restoreSaved || storageSaveFailed) {
          alert("Backup loaded, but it could not be saved on this phone. Export a backup to keep a copy.");
        } else {
          alert("✅ Backup imported successfully!" + (decision.message ? "\n\n" + decision.message : ""));
        }
        e.target.value = "";
      } catch (err) {
        alert("❌ Invalid backup file");
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  // ==================== DERIVED DATA ====================
  const completedRounds = rounds.filter((r) => r.completed);

  // Sorted courses (newest first)
  const sortedCourses = [...courses].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Sorted players by current OG index (best first)
  const sortedPlayers = [...players].sort((a, b) => a.handicap - b.handicap);

  // Recent completed rounds for homepage
  const recentRounds = [...completedRounds]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);


  const currentCourseForActiveRound = getCurrentCourse();
  const activeHolesInPlay =
    activeRound && currentCourseForActiveRound
      ? getHolesInPlay(currentCourseForActiveRound, activeRound)
      : [];
  const activeRoundFormatLabel =
    activeRound && currentCourseForActiveRound
      ? getRoundFormatLabel(currentCourseForActiveRound, activeRound)
      : "";

  const isPlaySurfaceActive = Boolean(activeRound && currentCourseForActiveRound && !roundPaused);
  useScreenWakeLock(isPlaySurfaceActive);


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
    storageSaveFailed,
    persistPausedRound,
    savedToast,
    activeTab,
    setActiveTab,
    isCourseModalOpen,
    isPlayerModalOpen,
    editingCourseId,
    editingPlayerId,
    isStartRoundModalOpen,
    setIsStartRoundModalOpen,
    manualScorePlayers,
    setManualScorePlayers,
    homeQuitOpen,
    setHomeQuitOpen,
    selectedCourseForStart,
    teeIdForStart,
    setTeeIdForStart,
    teeGenderForStart,
    selectedPlayersForStart,
    roundLengthForStart,
    setRoundLengthForStart,
    nineSideForStart,
    startingHoleForStart,
    setStartingHoleForStart,
    scoringModeForStart,
    setScoringModeForStartRound,
    recapRoundId,
    setRecapRoundId,
    meId,
    me,
    singlePlayer,
    myWhs,
    backupPromptOpen,
    downloadPreWhsBackup,
    dismissPreWhsBackup,
    viewingRoundId,
    setViewingRoundId,
    playerDetailModal,
    setPlayerDetailModal,
    showInstallButton,
    openAddCourseModal,
    openEditCourseModal,
    closeCourseModal,
    handleSaveCourse,
    handleDeleteCourse,
    mapSetupCourseId,
    openHoleMapSetup,
    closeHoleMapSetup,
    handleSaveHoleMap,
    handleAutosaveHoleMap,
    handleSaveBag,
    openAddPlayerModal,
    openEditPlayerModal,
    closePlayerModal,
    handleSavePlayer,
    handleDeletePlayer,
    openStartRoundModal,
    selectCourseForStart,
    setTeeGenderForStartRound,
    startCourseNeedsTee,
    setNineSideForStartRound,
    togglePlayerForRound,
    startRound,
    getCurrentCourse,
    updateScore,
    adjustScore,
    incrementLiveStroke,
    decrementLiveStroke,
    penaltyLiveStroke,
    holeOutLiveStroke,
    setScoreToPar,
    clearScore,
    updateFastDraft,
    commitFastHole,
    saveActiveRound,
    savePartialRound,
    pauseActiveRound,
    resumePausedRound,
    restartActiveRound,
    deleteActiveRound,
    resumeIncompleteRound,
    saveFinishedRoundEdits,
    viewingRound,
    viewingCourse,
    exportBackup,
    handleLoadTestData,
    backupNow,
    importBackup,
    sortedCourses,
    sortedPlayers,
    recentRounds,
    currentCourseForActiveRound,
    activeHolesInPlay,
    activeRoundFormatLabel,
    isPlaySurfaceActive,
    canFinishPartial: canSavePartialRound({
      activeRound,
      course: currentCourseForActiveRound,
      singlePlayer,
      meId,
    }),
    partialHolesPlayed: activeRound
      ? (singlePlayer && meId
          ? (activeRound.scores[meId] || []).length
          : Math.max(0, ...activeRound.playerIds.map((pid) => (activeRound.scores[pid] || []).length), 0))
      : 0,
  };
}

export type GolfApp = ReturnType<typeof useGolfApp>;
