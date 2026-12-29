"use client";

import { PlayHoleShell } from "@/components/PlayHoleShell";
import { StorageWarning } from "@/components/StorageWarning";
import { focusPlayerIdForRound } from "@/lib/me";
import { holeParFor, strokesThisHoleForRound } from "@/lib/roundFlow";
import type { GolfApp } from "@/hooks/useGolfApp";

export function PlayScreen({ app }: { app: GolfApp }) {
  const {
    activeRound,
    currentCourseForActiveRound,
    players,
    currentHole,
    activeHolesInPlay,
    activeRoundFormatLabel,
    manualScorePlayers,
    setManualScorePlayers,
    incrementLiveStroke,
    decrementLiveStroke,
    penaltyLiveStroke,
    holeOutLiveStroke,
    updateScore,
    adjustScore,
    setScoreToPar,
    clearScore,
    updateFastDraft,
    commitFastHole,
    setCurrentHole,
    saveActiveRound,
    savePartialRound,
    pauseActiveRound,
    restartActiveRound,
    deleteActiveRound,
    canFinishPartial,
    partialHolesPlayed,
    meId,
    storageSaveFailed,
    backupNow,
    rounds,
    courses,
    me,
  } = app;

  if (!activeRound || !currentCourseForActiveRound) return null;

    return (
      <PlayHoleShell
        activeRound={activeRound}
        course={currentCourseForActiveRound}
        players={players}
        currentHole={currentHole}
        holesInPlay={activeHolesInPlay}
        formatLabel={activeRoundFormatLabel}
        manualScorePlayers={manualScorePlayers}
        onSetManual={(playerId, manual) =>
          setManualScorePlayers((prev) =>
            manual
              ? prev.includes(playerId)
                ? prev
                : [...prev, playerId]
              : prev.filter((id) => id !== playerId)
          )
        }
        onIncrement={(playerId, lie) => incrementLiveStroke(playerId, currentHole, lie)}
        onDecrement={(playerId) => decrementLiveStroke(playerId, currentHole)}
        onPenalty={(playerId, lie) => penaltyLiveStroke(playerId, currentHole, lie)}
        onHoleOut={(playerId) => holeOutLiveStroke(playerId, currentHole)}
        onUpdateScore={(playerId, score) => updateScore(playerId, currentHole, score)}
        onAdjustScore={(playerId, delta) => adjustScore(playerId, currentHole, delta)}
        onSetToPar={(playerId) => setScoreToPar(playerId, currentHole, holeParFor(currentCourseForActiveRound, currentHole))}
        onClearScore={(playerId) => clearScore(playerId, currentHole)}
        onFastDraft={(playerId, draft) => updateFastDraft(playerId, currentHole, draft)}
        onFastCommit={(playerId) => commitFastHole(playerId, currentHole)}
        onGoToHole={(hole) => setCurrentHole(hole)}
        onFinish={() => saveActiveRound(true)}
        onPause={pauseActiveRound}
        onRestart={restartActiveRound}
        onDelete={deleteActiveRound}
        canFinishPartial={canFinishPartial}
        holesPlayed={partialHolesPlayed}
        onFinishPartial={savePartialRound}
        focusPlayerId={focusPlayerIdForRound(activeRound, meId)}
        storageWarning={storageSaveFailed ? <StorageWarning compact onBackup={backupNow} /> : undefined}
        bag={me?.bag}
        strokesThisHole={strokesThisHoleForRound({
          activeRound,
          course: currentCourseForActiveRound,
          currentHole,
          meId,
          rounds,
          courses,
        })}
      />
    );
}
