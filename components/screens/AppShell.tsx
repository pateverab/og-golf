"use client";

import { Modal } from "@/components/Modal";
import { StorageWarning } from "@/components/StorageWarning";
import { CourseForm } from "@/components/CourseForm";
import { HoleMapSetup } from "@/components/HoleMapSetup";
import { PlayerForm } from "@/components/PlayerForm";
import { PlayerDetailModal } from "@/components/PlayerDetailModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import { QuitRoundModal } from "@/components/QuitRoundModal";
import { optionPillClass } from "@/lib/selectable";
import { playerUsesStartingHandicap } from "@/lib/calculations";
import { getStartingHoleForRound } from "@/lib/activeRound";
import { HomeScreen } from "@/components/screens/HomeScreen";
import { StatsScreen } from "@/components/screens/StatsScreen";
import { RoundsScreen } from "@/components/screens/RoundsScreen";
import { SetupScreen } from "@/components/screens/SetupScreen";
import type { GolfApp } from "@/hooks/useGolfApp";

export function AppShell({ app }: { app: GolfApp }) {
  const {
    storageSaveFailed,
    backupNow,
    activeTab,
    setActiveTab,
    savedToast,
    showInstallButton,
    activeRound,
    roundPaused,
    currentCourseForActiveRound,
    currentHole,
    resumePausedRound,
    setHomeQuitOpen,
    homeQuitOpen,
    restartActiveRound,
    deleteActiveRound,
    savePartialRound,
    canFinishPartial,
    partialHolesPlayed,
    isCourseModalOpen,
    closeCourseModal,
    editingCourseId,
    courses,
    handleSaveCourse,
    mapSetupCourseId,
    closeHoleMapSetup,
    handleSaveHoleMap,
    handleAutosaveHoleMap,
    isPlayerModalOpen,
    closePlayerModal,
    singlePlayer,
    editingPlayerId,
    meId,
    players,
    rounds,
    handleSavePlayer,
    playerDetailModal,
    setPlayerDetailModal,
  } = app;

  return (
    <div className="min-h-screen pb-20">
      {/* Top Navigation / Header */}
      <header className="sticky top-0 z-40 bg-og-surface/95 backdrop-blur border-b border-og-divider">
        <div className="max-w-4xl mx-auto px-5 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5">
          <div className="order-1 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-og-accent flex items-center justify-center">
              <span className="text-og-on-accent text-xl font-bold">⛳</span>
            </div>
            <div>
              <div className="font-semibold text-2xl tracking-tight whitespace-nowrap">OG Golf</div>
              <div className="text-[10px] text-og-muted -mt-1 whitespace-nowrap">PRIVATE • FAST • SIMPLE</div>
            </div>
          </div>

          {!storageSaveFailed && (
            <div className="hidden sm:block sm:order-2">
              <div className="saved-indicator">
                <span className="inline-block w-1.5 h-1.5 bg-og-success rounded-full animate-pulse" />
                Saved locally
              </div>
            </div>
          )}

          {/* Clubhouse / Sunlight: next to the logo on phones, at the end of the row on wider screens. */}
          <div className="order-2 sm:order-4">
            <ThemeToggle />
          </div>

          <div className="order-3 w-full sm:w-auto flex gap-1 text-sm">
              <button
                onClick={() => setActiveTab("home")}
                className={`flex-1 sm:flex-none px-4 py-2 sm:py-1.5 rounded-full transition ${optionPillClass(activeTab === "home")} ${activeTab === "home" ? "font-semibold" : ""}`}
              >
                Home
              </button>
              <button
                onClick={() => setActiveTab("rounds")}
                className={`flex-1 sm:flex-none px-4 py-2 sm:py-1.5 rounded-full transition ${optionPillClass(activeTab === "rounds")} ${activeTab === "rounds" ? "font-semibold" : ""}`}
              >
                Rounds
              </button>
              <button
                onClick={() => setActiveTab("stats")}
                className={`flex-1 sm:flex-none px-4 py-2 sm:py-1.5 rounded-full transition ${optionPillClass(activeTab === "stats")} ${activeTab === "stats" ? "font-semibold" : ""}`}
              >
                Stats
              </button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-5 pt-6">
        {storageSaveFailed && (
          <div className="mb-6">
            <StorageWarning onBackup={backupNow} />
          </div>
        )}
        {savedToast && !storageSaveFailed && activeTab === "home" && (
          <div
            role="status"
            aria-live="polite"
            data-control="saved-toast"
            className="fixed left-1/2 -translate-x-1/2 bottom-[max(20px,env(safe-area-inset-bottom))] z-50 w-[calc(100%-32px)] max-w-md rounded-2xl border-2 border-og-accent-line bg-og-surface text-og-text px-4 py-3 text-center text-sm font-semibold shadow-xl pointer-events-none"
          >
            Round saved — tap Resume to keep playing
          </div>
        )}
                {/* Install on iPhone — only when iOS Safari and not already standalone */}
        {showInstallButton && (
          <button
            onClick={() => {
              alert("📱 How to install OG Golf on your iPhone:\n\n" +
                    "1. Tap the Share button (📤) at the bottom\n" +
                    "2. Scroll down and tap 'Add to Home Screen'\n" +
                    "3. Tap 'Add'");
            }}
            className="w-full mb-6 py-4 bg-og-accent hover:bg-og-accent-hover text-og-on-accent font-semibold rounded-3xl text-lg flex items-center justify-center gap-2 transition shadow-lg"
          >
            📱 Install OG Golf on iPhone
          </button>
        )}
        {/* ========== RESUME BANNER (round saved for later) ========== */}
        {activeRound && roundPaused && activeTab !== "rounds" && (
          <div
            data-control="resume-banner"
            className="golf-card rounded-3xl p-5 mb-6 border-2 border-og-accent-line"
          >
            <div className="flex items-center gap-2 text-[11px] tracking-[2px] font-semibold text-og-accent-text">
              <span className="inline-block w-2 h-2 bg-og-live rounded-full" aria-hidden="true" />
              {storageSaveFailed ? "ROUND IN PROGRESS" : "SAVED FOR LATER"}
            </div>
            <div className="mt-1 text-lg font-semibold leading-snug" data-control="resume-banner-text">
              Round in progress at {currentCourseForActiveRound?.name ?? "Unknown course"} · Hole {currentHole}
              {activeRound.scoringMode === "detailed" ? " · Detailed" : ""}
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={resumePausedRound}
                disabled={!currentCourseForActiveRound}
                data-control="resume"
                className="flex-1 golf-btn text-xl py-5 rounded-2xl font-bold shadow-lg active:scale-[0.985] disabled:opacity-40"
              >
                ▶ Resume
              </button>
              <button
                type="button"
                onClick={() => setHomeQuitOpen(true)}
                data-control="banner-quit"
                className="px-6 rounded-2xl border-2 border-og-danger text-og-danger text-lg font-bold active:bg-og-danger/10"
              >
                Quit
              </button>
            </div>
          </div>
        )}
        {activeRound && (
          <QuitRoundModal
            open={homeQuitOpen}
            courseName={currentCourseForActiveRound?.name ?? "Unknown course"}
            currentHole={currentHole}
            startingHole={
              currentCourseForActiveRound
                ? getStartingHoleForRound(currentCourseForActiveRound, activeRound)
                : activeRound.startingHole
            }
            onClose={() => setHomeQuitOpen(false)}
            onSaveForLater={() => setHomeQuitOpen(false)}
            onRestart={restartActiveRound}
            onDelete={deleteActiveRound}
            canFinishPartial={canFinishPartial}
            holesPlayed={partialHolesPlayed}
            onFinishPartial={savePartialRound}
          />
        )}

        {/* ========== HOME VIEW ========== */}
        {activeTab === "home" && <HomeScreen app={app} />}


        {/* ========== STATS VIEW ========== */}
        {activeTab === "stats" && <StatsScreen app={app} />}


        {/* ========== ROUNDS / HISTORY VIEW ========== */}
        {activeTab === "rounds" && <RoundsScreen app={app} />}
      </div>

         {/* ========== START ROUND MODAL ========== */}
      <SetupScreen app={app} />

      {/* Add / Edit Course Modal */}
      <Modal
        isOpen={isCourseModalOpen}
        onClose={closeCourseModal}
        title={editingCourseId ? "Edit Course" : "Add New Course"}
        size="lg"
      >
        <CourseForm
          key={editingCourseId ?? "new-course"}
          initialCourse={
            editingCourseId ? courses.find((c) => c.id === editingCourseId) ?? null : null
          }
          onSave={handleSaveCourse}
          onCancel={closeCourseModal}
        />
      </Modal>

      {mapSetupCourseId && courses.find((c) => c.id === mapSetupCourseId) && (
        <HoleMapSetup
          course={courses.find((c) => c.id === mapSetupCourseId)!}
          onSave={handleSaveHoleMap}
          onAutosave={handleAutosaveHoleMap}
          onClose={closeHoleMapSetup}
        />
      )}

      {/* Add / Edit Player Modal */}
      <Modal
        isOpen={isPlayerModalOpen}
        onClose={closePlayerModal}
        title={
          singlePlayer && editingPlayerId && editingPlayerId === meId
            ? "Edit My Profile"
            : editingPlayerId
              ? "Edit Player"
              : "Add New Player"
        }
      >
        <PlayerForm
          key={editingPlayerId ?? "new-player"}
          initialPlayer={
            editingPlayerId ? players.find((p) => p.id === editingPlayerId) ?? null : null
          }
          hasCalculatedIndex={
            editingPlayerId
              ? !playerUsesStartingHandicap(editingPlayerId, rounds, courses)
              : false
          }
          onSave={handleSavePlayer}
          onCancel={closePlayerModal}
        />
      </Modal>

                  {/* Improved Player Detail Modal */}
      <PlayerDetailModal
        isOpen={!!playerDetailModal}
        onClose={() => setPlayerDetailModal(null)}
        player={playerDetailModal 
          ? players.find((p) => p.id === playerDetailModal.playerId) || null 
          : null}
        round={playerDetailModal 
          ? rounds.find((r) => r.id === playerDetailModal.roundId) || null 
          : null}
        course={playerDetailModal 
          ? courses.find((c) => c.id === 
              rounds.find((r) => r.id === playerDetailModal.roundId)?.courseId) || null 
          : null}
        playerScore={playerDetailModal 
          ? rounds.find((r) => r.id === playerDetailModal.roundId)
              ?.playerScores.find((ps) => ps.playerId === playerDetailModal.playerId) || null 
          : null}
      />

      {/* Footer note */}
      <div className="text-center text-[10px] text-og-muted mt-12 pb-6">
        All data saved privately in your browser (localStorage). Nothing leaves your device.
      </div>
    </div>
  );
}
