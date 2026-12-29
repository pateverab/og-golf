"use client";

import { useGolfApp } from "@/hooks/useGolfApp";
import { PlayScreen } from "@/components/screens/PlayScreen";
import { AppShell } from "@/components/screens/AppShell";

export default function GolfScoreTracker() {
  const app = useGolfApp();

  // ========== ACTIVE ROUND: the frozen hole screen is the ONLY thing rendered ==========
  // No header tabs, install CTA, leaderboard, scorecard, export, or footer sits
  // under / behind it. PlayHoleShell locks html/body while mounted.
  if (app.isPlaySurfaceActive) {
    return <PlayScreen app={app} />;
  }

  return <AppShell app={app} />;
}
