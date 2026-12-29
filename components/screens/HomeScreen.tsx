"use client";

import { PlayerForm } from "@/components/PlayerForm";
import { MyBagPanel } from "@/components/MyBagPanel";
import { RoundSummaryRight } from "@/components/RoundSummaryRight";
import { getCourseTotalPar } from "@/lib/calculations";
import { hasTestDataLoaded } from "@/lib/testData";
import { OG_INDEX_LABEL, indexPairLabel } from "@/lib/whs";
import type { GolfApp } from "@/hooks/useGolfApp";

export function HomeScreen({ app }: { app: GolfApp }) {
  const {
    backupPromptOpen,
    downloadPreWhsBackup,
    dismissPreWhsBackup,
    activeRound,
    openStartRoundModal,
    courses,
    singlePlayer,
    me,
    players,
    sortedCourses,
    openAddCourseModal,
    openEditCourseModal,
    handleDeleteCourse,
    openHoleMapSetup,
    handleSaveBag,
    storageHydrated,
    myWhs,
    openEditPlayerModal,
    handleSavePlayer,
    openAddPlayerModal,
    sortedPlayers,
    handleDeletePlayer,
    setActiveTab,
    recentRounds,
    setViewingRoundId,
    meId,
    handleLoadTestData,
    exportBackup,
    importBackup,
  } = app;

  return (
          <>
            {backupPromptOpen && (
              <div className="golf-card rounded-3xl p-5 mb-6 border-2 border-og-accent-line" data-control="whs-backup-prompt">
                <div className="font-semibold">Your index is now WHS-style</div>
                <p className="text-sm text-og-muted mt-1">
                  We saved a copy of your data from before the update. Download it once to keep it safe.
                </p>
                <div className="mt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={downloadPreWhsBackup}
                    data-control="whs-backup-download"
                    className="flex-1 golf-btn py-3 rounded-2xl font-semibold"
                  >
                    Download backup
                  </button>
                  <button
                    type="button"
                    onClick={dismissPreWhsBackup}
                    data-control="whs-backup-dismiss"
                    className="px-5 rounded-2xl border border-og-border font-semibold"
                  >
                    Not now
                  </button>
                </div>
              </div>
            )}
            {/* Hero / Big CTA */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 bg-og-surface text-og-accent-text text-xs tracking-[2px] px-4 py-1 rounded-full mb-3">
                ON THE COURSE • NO ACCOUNTS • PRIVATE
              </div>
              <h1 className="text-4xl font-semibold tracking-tighter mb-2">Ready to play?</h1>
              <p className="text-og-muted max-w-xs mx-auto">Track scores fast. Watch your OG index improve.</p>
            </div>

            {!activeRound && (
            <button
              onClick={openStartRoundModal}
              disabled={courses.length === 0 || (singlePlayer ? !me : players.length === 0)}
              data-control="start-round"
              className="w-full mb-8 golf-btn text-2xl py-7 rounded-3xl font-semibold shadow-xl disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.985]"
            >
              {singlePlayer
                ? !me
                  ? "Set up your profile first"
                  : courses.length === 0
                    ? "Add a course first"
                    : "▶  Start New Round"
                : courses.length === 0 || players.length === 0
                  ? "Add a course and players first"
                  : "▶  Start New Round"}
            </button>
            )}

            {/* MY COURSES */}
            <section className="mb-8">
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-xl font-semibold">My Courses</h2>
                <button onClick={openAddCourseModal} className="text-sm text-og-accent-text hover:underline">
                  + Add Course
                </button>
              </div>

              {sortedCourses.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {sortedCourses.map((course) => (
                    <div key={course.id} className="golf-card rounded-3xl p-6">
                      <div className="font-semibold text-[17px] leading-tight">{course.name}</div>
                      <div className="text-sm text-og-muted mt-1">{course.location}</div>
                      <div className="mt-4 text-sm font-medium text-og-accent-text">
                        {course.holes.length} holes • Total Par {getCourseTotalPar(course)}
                      </div>
                      <div className="mt-4 flex items-center gap-4">
                        <button
                          onClick={() => openEditCourseModal(course.id)}
                          className="text-xs text-og-accent-text hover:underline"
                        >
                          Edit course
                        </button>
                        <button
                          onClick={() => openHoleMapSetup(course.id)}
                          data-control="setup-hole-map"
                          className="text-xs text-og-accent-text hover:underline"
                        >
                          Set up hole map
                        </button>
                        <button
                          onClick={() => handleDeleteCourse(course.id)}
                          className="text-xs text-og-danger hover:text-og-danger"
                        >
                          Remove course
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="golf-card rounded-2xl p-8 text-center text-og-muted">No courses yet. Add your first one above.</div>
              )}
            </section>

            {/* ME (single-player): first-run setup, then a profile card */}
            {singlePlayer && storageHydrated && (
              <section className="mb-8" data-control="me-section">
                <div className="flex items-center justify-between mb-3 px-1">
                  <h2 className="text-xl font-semibold">Me</h2>
                </div>
                {me ? (
                  <div className="golf-card rounded-3xl p-6" data-control="me-card">
                    <div className="font-semibold text-[17px]" data-control="me-name">{me.name}</div>
                    {me.nickname && <div className="text-sm text-og-accent-text mt-0.5">“{me.nickname}”</div>}
                    <div className="mt-3 text-sm">
                      {OG_INDEX_LABEL}: <span className="font-semibold text-og-accent-text text-base" data-control="me-index">{me.handicap}</span>
                      <span className="block text-xs text-og-muted mt-0.5 tabular-nums" data-control="me-index-pair">
                        {indexPairLabel(me, myWhs?.records.length ?? 0)}
                      </span>
                    </div>
                    <button
                      onClick={() => openEditPlayerModal(me.id)}
                      data-control="me-edit"
                      className="mt-3 text-xs text-og-accent-text hover:underline"
                    >
                      Edit my profile
                    </button>
                  </div>
                ) : (
                  <div className="golf-card rounded-3xl p-6" data-control="me-setup">
                    <div className="font-semibold text-[17px]">Set up your profile</div>
                    <p className="text-sm text-og-muted mt-1 mb-4">
                      Just you. Your name and a starting OG index (your current handicap is a fine start).
                    </p>
                    <PlayerForm
                      key="me-setup"
                      initialPlayer={null}
                      hasCalculatedIndex={false}
                      onSave={handleSavePlayer}
                      submitLabel="Save my profile"
                    />
                  </div>
                )}
              </section>
            )}

            {singlePlayer && me?.bag && (
              <MyBagPanel bag={me.bag} onChange={handleSaveBag} />
            )}

            {/* MY PLAYERS (multiplayer only) */}
            {!singlePlayer && (
            <section className="mb-8">
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-xl font-semibold">My Players</h2>
                <button onClick={openAddPlayerModal} className="text-sm text-og-accent-text hover:underline">
                  + Add Player
                </button>
              </div>

              {sortedPlayers.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {sortedPlayers.map((player) => (
                    <div key={player.id} className="golf-card rounded-3xl p-6 flex justify-between items-start">
                      <div>
                        <div className="font-semibold text-[17px]">{player.name}</div>
                        {player.nickname && <div className="text-sm text-og-accent-text mt-0.5">“{player.nickname}”</div>}
                        <div className="mt-3 text-sm">
                          OG Index: <span className="font-semibold text-og-accent-text text-base">{player.handicap}</span>
                          <span className="block text-[10px] text-og-muted mt-0.5">Simplified · not USGA</span>
                        </div>
                        <div className="mt-3 flex items-center gap-4">
                          <button
                            onClick={() => openEditPlayerModal(player.id)}
                            className="text-xs text-og-accent-text hover:underline"
                          >
                            Edit player
                          </button>
                          <button
                            onClick={() => handleDeletePlayer(player.id)}
                            className="text-xs text-og-danger hover:text-og-danger"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="golf-card rounded-2xl p-8 text-center text-og-muted">Add players to start tracking rounds and OG index.</div>
              )}
            </section>
            )}

            {/* PAST ROUNDS PREVIEW */}
            <section>
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-xl font-semibold">Recent Rounds</h2>
                <button onClick={() => setActiveTab("rounds")} className="text-sm text-og-accent-text hover:underline">
                  View all →
                </button>
              </div>

              {recentRounds.length > 0 ? (
                <div className="space-y-2">
                  {recentRounds.map((round) => {
                    const c = courses.find((cc) => cc.id === round.courseId);
                    return (
                      <button
                        key={round.id}
                        onClick={() => {
                          setViewingRoundId(round.id);
                          setActiveTab("rounds");
                        }}
                        className="golf-card w-full text-left rounded-2xl p-5 flex items-center justify-between hover:border-og-accent-line/30"
                      >
                        <div>
                          <div className="font-medium">{c?.name || "Unknown course"}</div>
                          <div className="text-xs text-og-muted">{new Date(round.date).toLocaleDateString()}</div>
                        </div>
                        <div className="text-right text-sm text-og-accent-text">
                          <RoundSummaryRight round={round} singlePlayer={singlePlayer} courses={courses} meId={meId} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="golf-card rounded-2xl p-8 text-center text-og-muted">Complete your first round to see history here.</div>
              )}
                        </section>

            {/* ========== BACKUP & RESTORE ========== */}
            <section className="mt-8 pt-6 border-t border-og-border">
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-xl font-semibold">Backup & Restore</h2>
              </div>
              <div className="golf-card rounded-3xl p-6 space-y-4">
                <div className="text-sm text-og-muted">
                  Save all your courses, players, and rounds as a backup file.
                </div>

                <button
                  type="button"
                  onClick={handleLoadTestData}
                  disabled={!!activeRound || hasTestDataLoaded(players)}
                  className="w-full py-4 rounded-2xl border border-dashed border-og-border text-og-accent-text font-semibold hover:bg-og-raised transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {hasTestDataLoaded(players) ? "Test Data Loaded" : "Load Test Data"}
                </button>
                
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={exportBackup}
                    className="flex-1 py-4 rounded-2xl border border-og-accent-line text-og-accent-text font-semibold hover:bg-og-raised transition"
                  >
                    📤 Export Backup (JSON)
                  </button>
                  
                  <label className="flex-1 cursor-pointer">
                    <input
                      type="file"
                      accept=".json"
                      onChange={importBackup}
                      className="hidden"
                    />
                    <div className="py-4 rounded-2xl bg-og-accent text-og-on-accent font-semibold text-center hover:bg-og-accent-hover transition">
                      📥 Import Backup
                    </div>
                  </label>
                </div>
              </div>
            </section>

          </>
  );
}
