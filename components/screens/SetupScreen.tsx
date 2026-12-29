"use client";

import { Modal } from "@/components/Modal";
import { optionPillClass, optionSubtextClass, optionTileClass } from "@/lib/selectable";
import { is18HoleCourse } from "@/lib/calculations";
import { MULTIPLAYER_ENABLED } from "@/lib/features";
import { teeRatingFor } from "@/lib/tees";
import type { GolfApp } from "@/hooks/useGolfApp";

export function SetupScreen({ app }: { app: GolfApp }) {
  const {
    isStartRoundModalOpen,
    setIsStartRoundModalOpen,
    courses,
    selectCourseForStart,
    selectedCourseForStart,
    teeGenderForStart,
    setTeeGenderForStartRound,
    teeIdForStart,
    setTeeIdForStart,
    roundLengthForStart,
    setRoundLengthForStart,
    nineSideForStart,
    setNineSideForStartRound,
    startingHoleForStart,
    setStartingHoleForStart,
    players,
    togglePlayerForRound,
    selectedPlayersForStart,
    startRound,
    startCourseNeedsTee,
    singlePlayer,
    meId,
    scoringModeForStart,
    setScoringModeForStartRound,
  } = app;

  return (
      <Modal
        isOpen={isStartRoundModalOpen}
        onClose={() => setIsStartRoundModalOpen(false)}
        title="Start New Round"
        size="lg"
      >
        <div className="space-y-6">
          {/* Choose Course */}
          <div>
            <div className="text-sm font-medium text-og-accent-text mb-2">Select Course</div>
            {courses.length > 0 ? (
              <div className="grid grid-cols-1 gap-2">
                {courses.map((course) => (
                  <button
                    key={course.id}
                    onClick={() => selectCourseForStart(course.id)}
                    className={`text-left p-4 rounded-2xl border transition ${optionTileClass(selectedCourseForStart === course.id)}`}
                  >
                    <div className="font-medium">{course.name}</div>
                    <div className={`text-xs ${optionSubtextClass(selectedCourseForStart === course.id)}`}>{course.location} • {course.holes.length} holes</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-og-muted">No courses available. Add one first from the Home screen.</div>
            )}
          </div>

          {/* Tee (after course). Courses without tees play as before (no rating). */}
          {selectedCourseForStart && (() => {
            const startCourse = courses.find((c) => c.id === selectedCourseForStart);
            const tees = startCourse?.tees ?? [];
            if (!startCourse || tees.length === 0) return null;
            return (
              <div data-control="tee-picker">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-medium text-og-accent-text">Tee</div>
                  <div className="flex gap-1 text-xs" role="group" aria-label="Ratings">
                    {(["men", "women"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setTeeGenderForStartRound(g)}
                        aria-pressed={teeGenderForStart === g}
                        data-control={`tee-gender-${g}`}
                        className={`px-3 py-1.5 rounded-full border ${optionPillClass(teeGenderForStart === g)} ${teeGenderForStart === g ? "border-og-chip-selected-border font-semibold" : "border-og-border"}`}
                      >
                        {g === "men" ? "Men's" : "Women's"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {tees.map((t) => {
                    const rating = teeRatingFor(t, teeGenderForStart);
                    const selected = teeIdForStart === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!rating}
                        onClick={() => setTeeIdForStart(t.id)}
                        data-control="tee-option"
                        data-tee-name={t.name}
                        aria-pressed={selected}
                        className={`p-3 rounded-2xl border text-left transition disabled:opacity-40 disabled:cursor-not-allowed ${optionTileClass(selected)}`}
                      >
                        <div className="flex items-center gap-2 font-medium">
                          <span
                            className="inline-block w-3.5 h-3.5 rounded-full border border-og-border shrink-0"
                            style={{ backgroundColor: t.color }}
                            aria-hidden="true"
                          />
                          {t.name}
                        </div>
                        <div className={`text-xs tabular-nums mt-0.5 ${optionSubtextClass(selected)}`}>
                          {rating ? `${rating.rating.toFixed(1)} / ${rating.slope} · Par ${t.par}` : "No rating"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Round Options */}
          {selectedCourseForStart && (() => {
            const startCourse = courses.find((c) => c.id === selectedCourseForStart);
            if (!startCourse) return null;
            const courseIs18 = is18HoleCourse(startCourse);

            if (!courseIs18) {
              return (
                <div className="rounded-2xl border border-og-border p-4 text-sm text-og-accent-text">
                  9-hole course — round plays all holes (1–9). Hole 10 and 18-hole options are not available.
                </div>
              );
            }

            return (
              <div className="space-y-4">
                <div>
                  <div className="text-sm font-medium text-og-accent-text mb-2">Round Length</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setRoundLengthForStart(18)}
                      className={`p-4 rounded-2xl border text-left transition ${optionTileClass(roundLengthForStart === 18)}`}
                    >
                      <div className="font-medium">18 Holes</div>
                    </button>
                    <button
                      onClick={() => setRoundLengthForStart(9)}
                      className={`p-4 rounded-2xl border text-left transition ${optionTileClass(roundLengthForStart === 9)}`}
                    >
                      <div className="font-medium">9 Holes</div>
                    </button>
                  </div>
                </div>

                {roundLengthForStart === 9 && (
                  <div>
                    <div className="text-sm font-medium text-og-accent-text mb-2">Which Nine?</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setNineSideForStartRound("front")}
                        className={`p-4 rounded-2xl border text-left transition ${optionTileClass(nineSideForStart === "front")}`}
                      >
                        Front 9 (Holes 1-9)
                      </button>
                      <button
                        onClick={() => setNineSideForStartRound("back")}
                        className={`p-4 rounded-2xl border text-left transition ${optionTileClass(nineSideForStart === "back")}`}
                      >
                        Back 9 (Holes 10-18)
                      </button>
                    </div>
                  </div>
                )}

                {roundLengthForStart === 18 && (
                  <div>
                    <div className="text-sm font-medium text-og-accent-text mb-2">Starting Hole</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setStartingHoleForStart(1)}
                        className={`p-4 rounded-2xl border text-left transition ${optionTileClass(startingHoleForStart === 1)}`}
                      >
                        Hole 1
                      </button>
                      <button
                        onClick={() => setStartingHoleForStart(10)}
                        className={`p-4 rounded-2xl border text-left transition ${optionTileClass(startingHoleForStart === 10)}`}
                      >
                        Hole 10
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {selectedCourseForStart && (
            <div data-control="scoring-mode-picker">
              <div className="text-sm font-medium text-og-accent-text mb-2">Scoring</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScoringModeForStartRound("fast")}
                  aria-pressed={scoringModeForStart === "fast"}
                  data-control="scoring-mode-fast"
                  className={`p-4 rounded-2xl border text-left transition ${optionTileClass(scoringModeForStart === "fast")}`}
                >
                  <div className="font-medium">Fast</div>
                  <div className={`text-xs mt-0.5 ${optionSubtextClass(scoringModeForStart === "fast")}`}>
                    Score, putts, Next
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setScoringModeForStartRound("detailed")}
                  aria-pressed={scoringModeForStart === "detailed"}
                  data-control="scoring-mode-detailed"
                  className={`p-4 rounded-2xl border text-left transition ${optionTileClass(scoringModeForStart === "detailed")}`}
                >
                  <div className="font-medium">Detailed</div>
                  <div className={`text-xs mt-0.5 ${optionSubtextClass(scoringModeForStart === "detailed")}`}>
                    Lie + stroke clicker
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Choose Players (multiplayer only; single-player rounds are always just Me) */}
          {MULTIPLAYER_ENABLED && selectedCourseForStart && (
            <div>
              <div className="text-sm font-medium text-og-accent-text mb-2">Select Players (at least one)</div>
              <div className="space-y-2">
                {players.map((player) => (
                  <button
                    key={player.id}
                    onClick={() => togglePlayerForRound(player.id)}
                    className={`w-full flex justify-between items-center p-4 rounded-2xl border text-left transition ${optionTileClass(selectedPlayersForStart.includes(player.id))}`}
                  >
                    <div>
                      <div className="font-medium">{player.name}</div>
                      <div className={`text-xs ${optionSubtextClass(selectedPlayersForStart.includes(player.id))}`}>OG Index {player.handicap} · not USGA</div>
                    </div>
                    <div className={`w-6 h-6 rounded-full border flex items-center justify-center ${selectedPlayersForStart.includes(player.id) ? "bg-og-on-accent text-og-accent border-og-on-accent" : "border-og-border group-active:border-og-on-accent"}`}>
                      {selectedPlayersForStart.includes(player.id) && "✓"}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 flex gap-3">
            <button onClick={() => setIsStartRoundModalOpen(false)} className="flex-1 py-3.5 rounded-2xl border border-og-border font-semibold">
              Cancel
            </button>
            <button
              onClick={startRound}
              disabled={
                !selectedCourseForStart ||
                (startCourseNeedsTee && !teeIdForStart) ||
                (singlePlayer ? !meId : selectedPlayersForStart.length === 0)
              }
              data-control="start-round-confirm"
              className="golf-btn flex-1 py-3.5 rounded-2xl font-semibold disabled:opacity-50"
            >
              Start Round
            </button>
          </div>
        </div>
      </Modal>
  );
}
