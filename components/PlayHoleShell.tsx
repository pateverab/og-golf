"use client";

import { useEffect, useMemo, useState } from "react";
import type { ActiveRound, Club, Course, FastHoleDraft, Lie, Player } from "@/lib/types";
import { holeHasGreen, holeMapFor } from "@/lib/courseMap";
import { gpsAccuracyPoor, greenYardages } from "@/lib/geo";
import { suggestClub } from "@/lib/bag";
import { readYardageOptIn, writeYardageOptIn } from "@/lib/yardagePref";
import { requestYardagePermission, useHoleGps } from "@/hooks/useHoleGps";
import { YardageBar } from "@/components/YardageBar";
import { HoleMapPlayView } from "@/components/HoleMapPlayView";
import { FastScorePanel, initialFastDraft, useCompactHoleScreen } from "@/components/FastScorePanel";
import {
  defaultFastDraft,
  draftFromDetail,
  getFastDraft,
  getHoleDetail,
  pickedUpScore,
  scoringModeOf,
} from "@/lib/scoring";
import {
  getActiveTotalForPlayer,
  getActiveVsParForPlayer,
  getLiveStrokes,
  getPlayerScoreOnHole,
  getShotLogForHole,
  getStartingHoleForRound,
  pickNextUnscoredPlayer,
} from "@/lib/activeRound";
import { LiveStrokeClicker } from "@/components/LiveStrokeClicker";
import { HoleSummaryStrip } from "@/components/HoleSummaryStrip";
import { PlayCardOverlay } from "@/components/PlayCardOverlay";
import { MULTIPLAYER_ENABLED } from "@/lib/features";
import { QuitRoundModal } from "@/components/QuitRoundModal";
import { usePlaySurfaceLock } from "@/hooks/usePlaySurfaceLock";
import { OPTION_PRESSED_CLASS } from "@/lib/selectable";
import { CartLockOverlay, LockGlyph } from "@/components/CartLockOverlay";
import {
  clearCartLock,
  createCartLock,
  isCartLockedForRound,
  readCartLock,
  writeCartLock,
} from "@/lib/cartLock";

export interface PlayHoleShellProps {
  activeRound: ActiveRound;
  course: Course;
  players: Player[];
  currentHole: number;
  holesInPlay: number[];
  formatLabel: string;
  manualScorePlayers: string[];
  onSetManual: (playerId: string, manual: boolean) => void;
  /** +1 Stroke: always carries the lie the shot was played from. */
  onIncrement: (playerId: string, lie: Lie) => void;
  onDecrement: (playerId: string) => void;
  onPenalty: (playerId: string, lie?: Lie) => void;
  onHoleOut: (playerId: string) => void;
  onUpdateScore: (playerId: string, score: number) => void;
  onAdjustScore: (playerId: string, delta: number) => void;
  onSetToPar: (playerId: string) => void;
  onClearScore: (playerId: string) => void;
  onFastDraft: (playerId: string, draft: FastHoleDraft) => void;
  onFastCommit: (playerId: string) => boolean;
  onGoToHole: (hole: number) => void;
  /** Finish Round (Next on the last hole). */
  onFinish: () => void;
  /** Quit → Save and continue later: keep the round, park it on Home. */
  onPause: () => void;
  /** Quit → Start this round again (already confirmed in the modal). */
  onRestart: () => void;
  /** Quit → Quit and delete (already confirmed in the modal). */
  onDelete: () => void;
  canFinishPartial?: boolean;
  holesPlayed?: number;
  onFinishPartial?: () => void;
  /** Single-player mode: whose clicker/strip/Total this screen shows (Me). */
  focusPlayerId?: string | null;
  /** Strokes received on the current hole (tee'd rounds only); null/0 shows nothing. */
  strokesThisHole?: number | null;
  /** Shown only when a localStorage write failed. */
  storageWarning?: import("react").ReactNode;
  /** Me bag, used for the club-hint suggestion. */
  bag?: Club[];
}

function formatVsPar(vsPar: number): string {
  if (vsPar === 0) return "E";
  return vsPar > 0 ? `+${vsPar}` : String(vsPar);
}

/** vs-par color on the Total plate (a deep-green scoreboard in Sunlight). */
function totalVsParColor(vsPar: number): string {
  return vsPar < 0 ? "text-og-total-success" : vsPar > 0 ? "text-og-total-danger" : "text-og-total-text";
}

function vsParColor(vsPar: number): string {
  return vsPar < 0 ? "text-og-success" : vsPar > 0 ? "text-og-danger" : "text-og-accent-text";
}

/**
 * The frozen hole screen. One fixed frame, exactly the screen (100dvh + safe
 * areas), with zero document scroll: top bar, hole-summary strip (the only
 * horizontal scroller), player chips (multiplayer), ONE player's clicker, and
 * a Prev / Total / Next bottom bar. Leaderboard + per-hole grid
 * live behind the Card overlay. While mounted, html/body carry
 * `og-play-locked` and the document cannot scroll, pan, bounce, or pinch.
 */
export function PlayHoleShell({
  activeRound,
  course,
  players,
  currentHole,
  holesInPlay,
  formatLabel,
  manualScorePlayers,
  onSetManual,
  onIncrement,
  onDecrement,
  onPenalty,
  onHoleOut,
  onUpdateScore,
  onAdjustScore,
  onSetToPar,
  onClearScore,
  onFastDraft,
  onFastCommit,
  onGoToHole,
  onFinish,
  onPause,
  onRestart,
  onDelete,
  canFinishPartial,
  holesPlayed,
  onFinishPartial,
  focusPlayerId,
  strokesThisHole,
  storageWarning,
  bag,
}: PlayHoleShellProps) {
  usePlaySurfaceLock(true);

  // Single-player mode: the screen only ever shows Me (or, for an old
  // multiplayer round Me wasn't in, its first player). Others' data is kept.
  const focusId =
    focusPlayerId && activeRound.playerIds.includes(focusPlayerId)
      ? focusPlayerId
      : activeRound.playerIds[0];
  const playerIds = MULTIPLAYER_ENABLED || !focusId ? activeRound.playerIds : [focusId];
  const isMulti = MULTIPLAYER_ENABLED && playerIds.length > 1;
  const par = course.holes.find((h) => h.number === currentHole)?.par ?? 4;
  const holeIndex = holesInPlay.indexOf(currentHole);
  const isLastHole = holeIndex >= 0 && holeIndex === holesInPlay.length - 1;

  const scoreOn = (pid: string) => getPlayerScoreOnHole(activeRound, pid, currentHole);
  const firstUnscored = () => playerIds.find((pid) => scoreOn(pid) === null) ?? playerIds[0];

  const [selectedId, setSelectedId] = useState<string>(() => firstUnscored());
  const [cardOpen, setCardOpen] = useState(false);
  const [quitOpen, setQuitOpen] = useState(false);
  const [manualRaw, setManualRaw] = useState("");
  // Cart lock: a UI shield only (scores untouched), persisted per round id.
  const [cartLocked, setCartLocked] = useState(false);
  useEffect(() => {
    setCartLocked(isCartLockedForRound(readCartLock(), activeRound.id));
  }, [activeRound.id]);
  const lockCart = () => {
    setCardOpen(false);
    setQuitOpen(false);
    writeCartLock(createCartLock(activeRound.id));
    setCartLocked(true);
  };
  const unlockCart = () => {
    clearCartLock();
    setCartLocked(false);
  };

  // New hole → first player who still needs a score on it.
  useEffect(() => {
    setSelectedId(firstUnscored());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentHole]);

  const activeId = playerIds.includes(selectedId) ? selectedId : playerIds[0];
  const activePlayer = players.find((p) => p.id === activeId);
  const activeName = activePlayer?.name ?? "Player";
  const committed = scoreOn(activeId);
  useEffect(() => {
    setManualRaw(committed == null ? "" : String(committed));
  }, [committed, currentHole, activeId]);
  const liveCount = getLiveStrokes(activeRound, activeId, currentHole);
  const showManual = manualScorePlayers.includes(activeId);
  const total = getActiveTotalForPlayer(activeRound, course, activeId);
  const vsPar = getActiveVsParForPlayer(activeRound, course, activeId);
  const holeShots = getShotLogForHole(activeRound, activeId, currentHole);
  const scoringMode = scoringModeOf(activeRound);
  const compact = useCompactHoleScreen();
  const storedDraft = getFastDraft(activeRound, activeId, currentHole);
  const storedDetail = getHoleDetail(activeRound, activeId, currentHole);
  const fastDraft = storedDraft ?? draftFromDetail(storedDetail, committed, par);
  const hasGreen = holeHasGreen(course, currentHole);
  const holeMap = holeMapFor(course, currentHole);
  const [yardageOptIn, setYardageOptIn] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  useEffect(() => {
    setYardageOptIn(readYardageOptIn());
  }, []);
  const gpsActive = hasGreen && yardageOptIn && !quitOpen;
  const { fix, error: gpsError } = useHoleGps(gpsActive);
  const yardages = useMemo(() => (fix && holeMap ? greenYardages(fix, holeMap) : null), [fix, holeMap]);
  const clubHint = useMemo(() => {
    if (!yardages || gpsAccuracyPoor(fix?.accuracyM)) return null;
    return suggestClub(yardages.center, bag, course.elevationM);
  }, [yardages, fix?.accuracyM, bag, course.elevationM]);
  const enableYardages = async () => {
    const ok = await requestYardagePermission();
    if (!ok) return;
    writeYardageOptIn(true);
    setYardageOptIn(true);
  };

  useEffect(() => {
    if (scoringMode !== "fast") return;
    if (!storedDraft && committed === null) onFastDraft(activeId, defaultFastDraft(par));
    // Persist the visible default so pause / resume restores par and 2 putts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentHole, activeId, scoringMode]);

  const handleHoleOut = () => {
    onHoleOut(activeId);
    const next = pickNextUnscoredPlayer(
      playerIds,
      activeId,
      (pid) => pid === activeId || scoreOn(pid) !== null
    );
    if (next) setSelectedId(next);
  };

  const goPrev = () => {
    if (holeIndex > 0) onGoToHole(holesInPlay[holeIndex - 1]);
  };
  const goNext = () => {
    if (scoringMode === "fast") onFastCommit(activeId);
    if (holeIndex >= 0 && holeIndex < holesInPlay.length - 1) onGoToHole(holesInPlay[holeIndex + 1]);
  };
  const handleFinish = () => {
    if (scoringMode === "fast") onFastCommit(activeId);
    onFinish();
  };

  const handleRestart = () => {
    setQuitOpen(false);
    onRestart();
    // Same hole may stay current (restart from hole 1 on hole 1): reset explicitly.
    setSelectedId(playerIds[0]);
    setCardOpen(false);
  };

  return (
    <div
      className="og-play-shell bg-og-bg text-og-text"
      data-play-root
    >
      {/* Top bar: course, hole, par, Card, Pause */}
      <header className="flex-none w-full max-w-xl mx-auto px-3 pt-[clamp(4px,1dvh,10px)] pb-[clamp(4px,1dvh,8px)] flex items-center gap-1.5">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium tracking-wider text-og-accent-text truncate">
            {course.name} · {formatLabel}
          </div>
          <div className="flex items-baseline gap-1.5 leading-tight whitespace-nowrap" data-control="hole-title-row">
            <span className="text-[clamp(20px,3.6dvh,26px)] font-bold tabular-nums" data-control="hole-title">
              Hole {currentHole}
            </span>
            <span className="shrink-0 text-sm font-semibold px-2 py-px rounded-full bg-og-par-pill text-og-on-par-pill">
              Par {par}
            </span>
            {strokesThisHole ? (
              <span
                className="shrink-0 text-[11px] font-bold tabular-nums leading-none px-1.5 py-1 rounded-full border border-og-accent-line text-og-accent-text"
                data-control="hole-strokes"
                aria-label={`${Math.abs(strokesThisHole)} stroke${Math.abs(strokesThisHole) === 1 ? "" : "s"} ${strokesThisHole > 0 ? "received" : "given back"} on this hole`}
                title="Strokes received (OG Index, WHS-style)"
              >
                {strokesThisHole > 0 ? `+${strokesThisHole}` : `−${Math.abs(strokesThisHole)}`}
              </span>
            ) : null}
            {holeIndex >= 0 && (
              <span className="min-w-0 truncate text-[11px] text-og-muted tabular-nums">
                {holeIndex + 1}/{holesInPlay.length}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={lockCart}
          data-control="cart-lock"
          aria-label="Lock screen (cart lock)"
          title="Lock screen"
          className="shrink-0 h-[clamp(40px,6.5dvh,48px)] w-10 rounded-xl border-2 border-og-border text-og-accent-text flex items-center justify-center active:bg-og-accent-pressed active:text-og-on-accent active:border-og-accent-pressed"
        >
          <LockGlyph size={18} />
        </button>
        <button
          type="button"
          onClick={() => setCardOpen(true)}
          data-control="card"
          className="shrink-0 h-[clamp(40px,6.5dvh,48px)] px-3 rounded-xl border-2 border-og-accent-line text-og-accent-text text-sm font-bold active:bg-og-accent/15"
        >
          Card
        </button>
        <button
          type="button"
          onClick={() => setQuitOpen(true)}
          data-control="quit"
          className="shrink-0 h-[clamp(40px,6.5dvh,48px)] px-1.5 min-w-[48px] rounded-xl border-2 border-og-border bg-og-surface text-og-text text-sm font-bold active:bg-og-raised"
        >
          Pause
        </button>
      </header>

      {storageWarning && <div className="flex-none w-full max-w-xl mx-auto px-3 pb-1">{storageWarning}</div>}

      {/* Hole-summary strip for the selected player: 3 earlier holes + now, swipe for more, tap to jump. */}
      <HoleSummaryStrip
        activeRound={activeRound}
        course={course}
        holesInPlay={holesInPlay}
        currentHole={currentHole}
        playerId={activeId}
        onJumpToHole={onGoToHole}
      />

      {/* Player chips (multiplayer): tap to switch whose clicker is shown */}
      {isMulti && (
        <div
          className="flex-none w-full max-w-xl mx-auto px-3 pb-[clamp(4px,1dvh,8px)] flex gap-[clamp(4px,1dvh,8px)]"
          role="tablist"
          aria-label="Players"
        >
          {playerIds.map((pid) => {
            const p = players.find((pl) => pl.id === pid);
            const selected = pid === activeId;
            const score = scoreOn(pid);
            const live = getLiveStrokes(activeRound, pid, currentHole);
            const state =
              score !== null ? `✓ ${score}` : live > 0 ? `Lying ${live}` : "—";
            return (
              <button
                key={pid}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedId(pid)}
                data-control="player-chip"
                className={`flex-1 min-w-0 h-[clamp(36px,6.5dvh,56px)] rounded-xl border-2 px-1.5 flex flex-col items-center justify-center leading-tight transition ${
                  selected
                    ? `bg-og-accent text-og-on-accent border-og-chip-selected-border ${OPTION_PRESSED_CLASS}`
                    : score !== null
                      ? `bg-og-raised border-og-border text-og-text ${OPTION_PRESSED_CLASS}`
                      : `bg-og-surface border-og-border ${OPTION_PRESSED_CLASS}`
                }`}
              >
                <span className="max-w-full truncate text-[clamp(12px,1.9dvh,15px)] font-semibold">
                  {p?.name.split(" ")[0] ?? "Player"}
                </span>
                <span
                  className={`text-[11px] tabular-nums font-semibold ${
                    selected ? "text-og-on-accent" : score !== null ? vsParColor(score - par) : "text-og-muted"
                  }`}
                >
                  {state}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <YardageBar
        compact={compact}
        hasGreen={hasGreen}
        optedIn={yardageOptIn}
        yardages={yardages}
        accuracyM={fix?.accuracyM ?? null}
        gpsError={gpsError}
        club={clubHint}
        onEnable={enableYardages}
        onOpenMap={() => setMapOpen(true)}
      />

      {/* Main: ONE player's clicker (or manual fallback). Never scrolls. */}
      <main className="flex-1 min-h-0 overflow-hidden w-full max-w-xl mx-auto px-3 flex flex-col justify-center">
        {showManual ? (
          <div className="w-full max-w-md mx-auto flex flex-col justify-center gap-[clamp(8px,1.8dvh,16px)]">
            <div className="text-center">
              <div className="text-sm font-semibold truncate">{activeName}</div>
              <div className="text-xs tracking-wider text-og-muted">MANUAL SCORE · HOLE {currentHole}</div>
            </div>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => onAdjustScore(activeId, -1)}
                className="score-btn"
                aria-label="Decrease score"
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                value={manualRaw}
                onChange={(e) => {
                  const raw = e.target.value;
                  setManualRaw(raw);
                  if (!raw.trim()) return;
                  const val = parseInt(raw, 10);
                  if (!isNaN(val)) onUpdateScore(activeId, val);
                }}
                onBlur={(e) => {
                  if (!e.target.value.trim()) onClearScore(activeId);
                }}
                placeholder={String(par)}
                aria-label="Hole score"
                className="score-input"
              />
              <button
                type="button"
                onClick={() => onAdjustScore(activeId, 1)}
                className="score-btn"
                aria-label="Increase score"
              >
                +
              </button>
            </div>
            <button
              type="button"
              onClick={() => onSetToPar(activeId)}
              className="w-full h-[clamp(48px,8dvh,64px)] rounded-2xl border-2 border-og-accent-line bg-og-raised active:bg-og-accent active:text-og-on-accent text-base font-bold text-og-accent-text transition"
            >
              Set to Par ({par})
            </button>
            <div className="flex items-center justify-between h-[clamp(28px,4dvh,36px)] px-1">
              <button
                type="button"
                onClick={() => onSetManual(activeId, false)}
                className="h-full text-sm text-og-accent-text underline underline-offset-2"
              >
                Use stroke clicker
              </button>
              {committed !== null && (
                <span className={`text-sm font-semibold tabular-nums ${vsParColor(committed - par)}`}>
                  This hole: {formatVsPar(committed - par)}
                </span>
              )}
            </div>
          </div>
        ) : scoringMode === "fast" ? (
          <FastScorePanel
            holeNumber={currentHole}
            par={par}
            compact={compact}
            pickedUpMaxScore={pickedUpScore(par, strokesThisHole ?? null)}
            draft={
              fastDraft.pickedUp
                ? { ...fastDraft, score: pickedUpScore(par, strokesThisHole ?? null) }
                : fastDraft.score == null
                  ? initialFastDraft(par, fastDraft)
                  : fastDraft
            }
            onChange={(draft) => onFastDraft(activeId, draft)}
          />
        ) : (
          <LiveStrokeClicker
            key={`${activeId}-${currentHole}`}
            playerName={activeName}
            holeNumber={currentHole}
            par={par}
            liveCount={liveCount}
            committedScore={committed}
            holeShots={holeShots}
            onIncrement={(lie) => onIncrement(activeId, lie)}
            onDecrement={() => onDecrement(activeId)}
            onPenalty={(lie) => onPenalty(activeId, lie)}
            onHoleOut={handleHoleOut}
            onEditManual={() => onSetManual(activeId, true)}
            onManual={() => onSetManual(activeId, true)}
          />
        )}
      </main>

      {/* Bottom bar: Prev · selected player's big round Total (committed holes) · Next / Finish */}
      <footer className="flex-none w-full max-w-xl mx-auto px-3 pt-[clamp(2px,0.6dvh,6px)] pb-[clamp(6px,1.4dvh,12px)] grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <button
          type="button"
          onClick={goPrev}
          disabled={holeIndex <= 0}
          data-control="prev"
          className="h-[clamp(48px,8dvh,64px)] rounded-2xl border-2 border-og-border text-og-accent-text text-lg font-bold active:bg-og-raised active:border-og-accent-line disabled:opacity-40 transition"
        >
          ← Prev
        </button>
        <div
          className="min-w-[104px] max-w-[150px] flex flex-col items-center justify-center rounded-2xl bg-og-total-bg px-2.5 py-1"
          data-control="totals"
        >
          <div className="max-w-full text-[10px] font-semibold tracking-wider text-og-total-label truncate leading-tight">
            TOTAL · {(activePlayer?.name.split(" ")[0] ?? "Player").toUpperCase()}
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="text-[clamp(40px,7dvh,56px)] font-extrabold tabular-nums leading-none text-og-total-text"
              data-control="total-value"
            >
              {total || "—"}
            </span>
            <span className="flex flex-col items-start leading-tight">
              {total ? (
                <span className={`text-[clamp(13px,2.2dvh,17px)] font-bold tabular-nums ${totalVsParColor(vsPar)}`} data-control="total-vspar">
                  {formatVsPar(vsPar)}
                </span>
              ) : null}
              {scoringMode !== "fast" && liveCount > 0 && committed === null ? (
                <span className="text-[10px] font-semibold tabular-nums text-og-total-sub whitespace-nowrap" data-control="total-live">
                  +{liveCount} this hole
                </span>
              ) : null}
            </span>
          </div>
        </div>
        {isLastHole ? (
          <button
            type="button"
            onClick={handleFinish}
            data-control="next"
            className="h-[clamp(48px,8dvh,64px)] rounded-2xl border-2 border-og-accent-line bg-og-accent text-og-on-accent text-base font-bold active:opacity-90 transition leading-tight"
          >
            Finish round
          </button>
        ) : (
          <button
            type="button"
            onClick={goNext}
            disabled={holeIndex < 0}
            data-control="next"
            className="h-[clamp(48px,8dvh,64px)] rounded-2xl border-2 border-og-border text-og-accent-text text-lg font-bold active:bg-og-raised active:border-og-accent-line disabled:opacity-40 transition"
          >
            Next →
          </button>
        )}
      </footer>

      <QuitRoundModal
        open={quitOpen}
        courseName={course.name}
        currentHole={currentHole}
        startingHole={getStartingHoleForRound(course, activeRound)}
        onClose={() => setQuitOpen(false)}
        onSaveForLater={() => {
          setQuitOpen(false);
          onPause();
        }}
        onRestart={handleRestart}
        onDelete={() => {
          setQuitOpen(false);
          onDelete();
        }}
        canFinishPartial={canFinishPartial}
        holesPlayed={holesPlayed}
        onFinishPartial={
          onFinishPartial
            ? () => {
                setQuitOpen(false);
                onFinishPartial();
              }
            : undefined
        }
      />

      {cartLocked && <CartLockOverlay onUnlock={unlockCart} />}

      {mapOpen && (
        <HoleMapPlayView
          course={course}
          holeNumber={currentHole}
          teeId={activeRound.tee?.teeId}
          fix={fix}
          onClose={() => setMapOpen(false)}
        />
      )}

      {cardOpen && (
        <PlayCardOverlay
          activeRound={activeRound}
          course={course}
          players={players}
          visiblePlayerIds={playerIds}
          holesInPlay={holesInPlay}
          currentHole={currentHole}
          onClose={() => setCardOpen(false)}
          onJumpToHole={(hole) => {
            onGoToHole(hole);
            setCardOpen(false);
          }}
        />
      )}
    </div>
  );
}
