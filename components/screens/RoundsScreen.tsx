"use client";

import { RoundExportPanel } from "@/components/RoundExportPanel";
import { RoundSummaryRight } from "@/components/RoundSummaryRight";
import {
  getRoundFormatLabel,
  getScoreVsParForPlayerInRound,
  getTotalScoreForPlayerInRound,
} from "@/lib/calculations";
import { roundFocusedOnPlayer } from "@/lib/me";
import { formatTeeLabel } from "@/lib/tees";
import { isPartialRound, partialTagLabel } from "@/lib/stats";
import { RoundHoleDetail } from "@/components/RoundHoleDetail";
import type { GolfApp } from "@/hooks/useGolfApp";

export function RoundsScreen({ app }: { app: GolfApp }) {
  const {
    activeRound,
    roundPaused,
    currentCourseForActiveRound,
    currentHole,
    setViewingRoundId,
    resumePausedRound,
    rounds,
    viewingRound,
    viewingCourse,
    viewingRoundId,
    singlePlayer,
    meId,
    myWhs,
    resumeIncompleteRound,
    players,
    setPlayerDetailModal,
    courses,
  } = app;

  return (
          <div>
            <h2 className="text-2xl font-semibold mb-4 px-1">Round History</h2>

            {activeRound && roundPaused && (
              <div
                data-control="rounds-saved-round"
                className="golf-card rounded-2xl p-5 mb-3 border-2 border-og-accent-line"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 basis-40 font-semibold leading-snug break-words">
                    Saved round · {currentCourseForActiveRound?.name ?? "Unknown course"} · Hole {currentHole}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setViewingRoundId(null);
                      resumePausedRound();
                    }}
                    disabled={!currentCourseForActiveRound}
                    data-control="rounds-resume"
                    className="golf-btn px-5 py-3 rounded-xl font-bold disabled:opacity-40"
                  >
                    ▶ Resume
                  </button>
                </div>
              </div>
            )}

            {rounds.length === 0 && !(activeRound && roundPaused) && (
              <div className="golf-card p-10 text-center rounded-3xl text-og-muted">
                No rounds recorded yet. Start one from the Home tab.
              </div>
            )}

            {/* Past Round Detail View */}
            {viewingRound && viewingCourse && (
              <div className="mb-8">
                <button onClick={() => setViewingRoundId(null)} className="text-sm text-og-accent-text mb-3">← Back to list</button>
                <div className="golf-card rounded-3xl p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-2xl font-semibold">{viewingCourse.name}</div>
                      <div className="text-og-accent-text">{new Date(viewingRound.date).toLocaleDateString()}</div>
                      <div className="text-sm text-og-muted mt-1">
                        {getRoundFormatLabel(viewingCourse, viewingRound)}
                      </div>
                      {partialTagLabel(viewingRound, meId) && (
                        <div className="text-sm font-semibold text-og-live mt-1" data-control="round-partial-tag">
                          {partialTagLabel(viewingRound, meId)}
                        </div>
                      )}
                      {singlePlayer && meId && viewingRound.playerScores.some((ps) => ps.playerId === meId) && (() => {
                        const rec = myWhs?.records.find((r) => r.roundIds.includes(viewingRound.id));
                        let text: string;
                        if (!viewingRound.tee) text = "Legacy round, not counted for the WHS-style index.";
                        else if (viewingRound.partial) text = "Partial round, not counted for the WHS-style index.";
                        else if (!viewingRound.completed) text = "Not counted until the round is finished.";
                        else if (rec) {
                          const ch = rec.courseHandicap === null ? "— (no index yet: par + 5 cap)" : String(rec.courseHandicap);
                          const how = rec.method === "9+expected" ? " · 9 holes + expected score" : rec.method === "9+9" ? " · two nines combined" : "";
                          text = `Course handicap ${ch} · Adjusted gross (NDB) ${rec.adjustedGross} · Differential ${rec.differential.toFixed(1)}${how}`;
                        } else if (myWhs?.pendingRoundIds.includes(viewingRound.id))
                          text = "9 holes: waiting for another nine to combine (no index yet).";
                        else text = "Not counted (not every hole in play was scored).";
                        return (
                          <div className="text-sm text-og-text mt-1 tabular-nums" data-control="round-whs">
                            {text}
                          </div>
                        );
                      })()}
                      {viewingRound.tee && (
                        <div className="text-sm text-og-muted flex items-center gap-1.5" data-control="round-tee">
                          <span
                            className="inline-block w-3 h-3 rounded-full border border-og-border"
                            style={{ backgroundColor: viewingRound.tee.color }}
                            aria-hidden="true"
                          />
                          {formatTeeLabel(viewingRound.tee)}
                        </div>
                      )}
                    </div>
                    {!viewingRound.completed && !isPartialRound(viewingRound) && (
                      <button
                        type="button"
                        onClick={() => resumeIncompleteRound(viewingRound.id)}
                        className="golf-btn px-5 py-2.5 rounded-xl text-sm font-semibold"
                      >
                        Resume Round
                      </button>
                    )}
                  </div>

                  <div className="mt-6 space-y-5">
                    {singlePlayer && meId && !viewingRound.playerScores.some((ps) => ps.playerId === meId) && (
                      <div className="text-sm text-og-muted" data-control="round-not-played">You didn&apos;t play this round.</div>
                    )}
                    {singlePlayer &&
                      viewingRound.playerScores.some((ps) => ps.playerId !== meId) && (
                        <div className="text-xs uppercase tracking-[1.5px] font-semibold text-og-muted -mb-2" data-control="round-readonly-note">
                          Played with others · read-only
                        </div>
                      )}
                    {[...viewingRound.playerScores]
                      .sort((a, b) => (singlePlayer ? Number(b.playerId === meId) - Number(a.playerId === meId) : 0))
                      .map((ps) => {
                      const pl = players.find((p) => p.id === ps.playerId);
                      const total = getTotalScoreForPlayerInRound(ps, viewingCourse);
                      const vsPar = getScoreVsParForPlayerInRound(ps, viewingCourse);
                      return (
                        <div
                          key={ps.playerId}
                          data-control={singlePlayer ? (ps.playerId === meId ? "round-me" : "round-other") : undefined}
                          className={`bg-og-surface rounded-2xl p-4 ${singlePlayer && ps.playerId !== meId ? "opacity-70" : ""}`}
                        >
                          <div className="flex justify-between items-baseline">
                            <button
                          onClick={() => setPlayerDetailModal({ playerId: ps.playerId, roundId: viewingRound.id })}
                          className="font-semibold text-left hover:text-og-accent-text active:opacity-80"
                        >
                          {pl?.name ?? "Unknown player"}
                          {singlePlayer && ps.playerId === meId && <span className="ml-2 text-xs text-og-accent-text">You</span>}
                        </button>
                            <div className="text-right">
                              <span className="text-2xl font-semibold tabular-nums">{total}</span>
                              <span className={`ml-2 text-sm font-medium ${vsPar < 0 ? "text-og-success" : vsPar > 0 ? "text-og-danger" : ""}`}>
                                {vsPar === 0 ? "E" : vsPar > 0 ? `+${vsPar}` : vsPar}
                              </span>
                            </div>
                          </div>
                          <div className="text-xs text-og-muted mt-1">{ps.scores.length} holes played</div>
                          <RoundHoleDetail round={viewingRound} course={viewingCourse} playerScore={ps} />
                        </div>
                      );
                    })}
                  </div>

                  {viewingRound.completed && (
                    <RoundExportPanel
                      round={singlePlayer ? roundFocusedOnPlayer(viewingRound, meId) : viewingRound}
                      course={viewingCourse}
                      players={players}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Round List */}
            {!viewingRoundId && rounds.length > 0 && (
              <div className="space-y-3">
                {[...rounds].sort((a, b) => b.date.localeCompare(a.date)).map((round) => {
                  const c = courses.find((cc) => cc.id === round.courseId);
                  return (
                    <div key={round.id} className="golf-card w-full text-left rounded-2xl p-5">
                      <button
                        type="button"
                        onClick={() =>
                          round.completed || isPartialRound(round)
                            ? setViewingRoundId(round.id)
                            : resumeIncompleteRound(round.id)
                        }
                        className="w-full text-left"
                      >
                        <div className="flex justify-between">
                          <div>
                            <div className="font-semibold">{c?.name}</div>
                            <div className="text-xs text-og-muted mt-0.5">{new Date(round.date).toLocaleDateString()}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm text-og-accent-text"><RoundSummaryRight round={round} singlePlayer={singlePlayer} courses={courses} meId={meId} /></div>
                            <div
                              className={`text-xs mt-0.5 ${round.completed ? "text-og-success" : "text-og-live"}`}
                              data-control={partialTagLabel(round, meId) ? "round-partial-tag" : undefined}
                            >
                              {round.completed
                                ? "Completed"
                                : partialTagLabel(round, meId) ?? "In progress"}
                            </div>
                          </div>
                        </div>
                      </button>
                      {!round.completed && !isPartialRound(round) && (
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => resumeIncompleteRound(round.id)}
                            data-control="round-resume"
                            className="golf-btn px-4 py-2 rounded-xl text-sm font-semibold"
                          >
                            Resume
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewingRoundId(round.id)}
                            className="golf-btn-secondary px-4 py-2 rounded-xl text-sm font-semibold"
                          >
                            View
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
  );
}
