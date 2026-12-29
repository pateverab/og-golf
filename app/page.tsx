"use client";

import { useGolfApp } from "@/hooks/useGolfApp";
import { PlayScreen } from "@/components/screens/PlayScreen";
import { AppShell } from "@/components/screens/AppShell";
import { RecapScreen } from "@/components/screens/RecapScreen";
import { isPartialRound } from "@/lib/stats";

export default function GolfScoreTracker() {
  const app = useGolfApp();

  // ========== ACTIVE ROUND: the frozen hole screen is the ONLY thing rendered ==========
  // No header tabs, install CTA, leaderboard, scorecard, export, or footer sits
  // under / behind it. PlayHoleShell locks html/body while mounted.
  if (app.isPlaySurfaceActive) {
    return <PlayScreen app={app} />;
  }

  const finishedRecap = app.recapRoundId ? app.rounds.find((r) => r.id === app.recapRoundId) : null;
  const historyRound = app.viewingRoundId ? app.rounds.find((r) => r.id === app.viewingRoundId) : null;
  const historyRecap =
    historyRound && (historyRound.completed || isPartialRound(historyRound)) ? historyRound : null;
  const recapRound = finishedRecap ?? historyRecap;
  const recapCourse = recapRound ? app.courses.find((c) => c.id === recapRound.courseId) : null;
  if (recapRound && recapCourse) {
    const fromHistory = !finishedRecap && Boolean(historyRecap);
    return (
      <RecapScreen
        round={recapRound}
        course={recapCourse}
        players={app.players}
        rounds={app.rounds}
        courses={app.courses}
        meId={app.meId}
        showDetails={fromHistory}
        onSaveEdits={
          fromHistory && recapRound.playerScores[0]
            ? (edits) => {
                const playerId =
                  recapRound.playerScores.find((ps) => ps.playerId === app.meId)?.playerId ??
                  recapRound.playerScores[0].playerId;
                app.saveFinishedRoundEdits(recapRound.id, playerId, edits);
              }
            : undefined
        }
        onDone={() => {
          if (fromHistory) {
            app.setViewingRoundId(null);
            app.setActiveTab("rounds");
            return;
          }
          app.setRecapRoundId(null);
          app.setActiveTab("home");
        }}
      />
    );
  }

  return <AppShell app={app} />;
}
