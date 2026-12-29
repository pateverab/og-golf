"use client";

import { PlayerStatsView } from "@/components/PlayerStatsView";
import { hasTestDataLoaded } from "@/lib/testData";
import type { GolfApp } from "@/hooks/useGolfApp";

export function StatsScreen({ app }: { app: GolfApp }) {
  const { singlePlayer, me, players, rounds, courses, handleLoadTestData } = app;
  return (
          <PlayerStatsView
            players={singlePlayer ? (me ? [me] : []) : players}
            rounds={rounds}
            courses={courses}
            title={singlePlayer ? "My Statistics" : undefined}
            onLoadTestData={handleLoadTestData}
            testDataLoaded={hasTestDataLoaded(players)}
          />
  );
}
