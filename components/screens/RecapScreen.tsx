"use client";

import { useMemo, useRef, useState } from "react";
import type { Course, Player, Round } from "@/lib/types";
import {
  getHolesInPlay,
  getRoundFormatLabel,
  getScoreVsParForPlayerInRound,
  getTotalScoreForPlayerInRound,
} from "@/lib/calculations";
import { computeWhsForPlayer, playedToToday, recapNetFigures } from "@/lib/whs";
import { recapStats } from "@/lib/scoring";
import { MarkedScore } from "@/components/MarkedScore";
import { RoundScorecard } from "@/components/RoundScorecard";
import { RoundHoleDetail } from "@/components/RoundHoleDetail";
import { FinishedRoundEditor, type FinishedHoleEdit } from "@/components/FinishedRoundEditor";
import { StatHelp } from "@/components/StatHelp";
import { formatTeeLabel } from "@/lib/tees";
import { partialTagLabel } from "@/lib/stats";
import {
  buildRoundExportData,
  captureScorecardImage,
  downloadRoundPdf,
  generateRoundTextSummary,
  getRoundExportFilename,
  shareFile,
  shareTextSummary,
} from "@/lib/roundExport";
import { mePlayerScoreInRound } from "@/lib/me";
import type { StatHelpKey } from "@/lib/statHelp";

function formatVsPar(vsPar: number): string {
  if (vsPar === 0) return "E";
  return vsPar > 0 ? `+${vsPar}` : String(vsPar);
}

function StatTile({
  label,
  value,
  sub,
  help,
}: {
  label: string;
  value: string;
  sub?: string;
  help: StatHelpKey;
}) {
  return (
    <div className="rounded-2xl border border-og-border bg-og-surface px-2 py-3 text-center">
      <div className="text-xl font-extrabold tabular-nums">{value}</div>
      <div className="text-[10px] font-semibold tracking-wider text-og-muted mt-0.5 inline-flex items-center justify-center gap-0.5">
        {label}
        <StatHelp stat={help} label={label} />
      </div>
      {sub && <div className="text-[10px] text-og-muted mt-0.5">{sub}</div>}
    </div>
  );
}

export function RecapScreen({
  round,
  course,
  players,
  rounds,
  courses,
  meId,
  onDone,
  showDetails = false,
  onSaveEdits,
}: {
  round: Round;
  course: Course;
  players: Player[];
  rounds: Round[];
  courses: Course[];
  meId: string | null;
  onDone: () => void;
  /** Past-round view: keep differentials and per-hole detail reachable. */
  showDetails?: boolean;
  onSaveEdits?: (edits: FinishedHoleEdit[]) => void;
}) {
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const playerScore = mePlayerScoreInRound(round, meId) ?? round.playerScores[0];
  const player = players.find((p) => p.id === playerScore?.playerId);
  const scorecardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const total = playerScore ? getTotalScoreForPlayerInRound(playerScore, course) : 0;
  const vsPar = playerScore ? getScoreVsParForPlayerInRound(playerScore, course) : 0;
  const stats = recapStats(playerScore?.details, playerScore?.scores ?? [], course);
  const inPlay = new Set(getHolesInPlay(course, round));
  const holes = [...course.holes].filter((h) => inPlay.has(h.number)).sort((a, b) => a.number - b.number);
  const front = holes.filter((h) => h.number <= 9);
  const back = holes.filter((h) => h.number > 9);
  const scoreOn = (n: number) => playerScore?.scores.find((s) => s.holeNumber === n)?.score ?? null;
  const figures = playerScore ? recapNetFigures({ round, course, playerScore }) : { net: null, handicapScore: null, courseHandicap: null };
  const detailsNote = useMemo(() => {
    if (!showDetails || !playerScore) return null;
    if (!round.tee) return "Legacy round, not counted for the WHS-style index.";
    if (round.partial) return "Partial round, not counted for the WHS-style index.";
    if (!round.completed) return "Not counted until the round is finished.";
    const whs = computeWhsForPlayer(playerScore.playerId, rounds, courses);
    const rec = whs.records.find((r) => r.roundIds.includes(round.id));
    if (rec) {
      const ch = rec.courseHandicap === null ? "— (no index yet: par + 5 cap)" : String(rec.courseHandicap);
      const how = rec.method === "9+expected" ? " · 9 holes + expected score" : rec.method === "9+9" ? " · two nines combined" : "";
      return `Course handicap ${ch} · Adjusted gross (NDB) ${rec.adjustedGross} · Differential ${rec.differential.toFixed(1)}${how}`;
    }
    if (whs.pendingRoundIds.includes(round.id)) return "9 holes: waiting for another nine to combine (no index yet).";
    return "Not counted (not every hole in play was scored).";
  }, [showDetails, playerScore, round, rounds, courses]);
  const sum = (list: typeof holes) => list.reduce((acc, h) => acc + (scoreOn(h.number) ?? 0), 0);

  const playedTo = useMemo(() => {
    if (!playerScore) return null;
    const others = rounds.filter((r) => r.id !== round.id);
    const indexBefore = computeWhsForPlayer(playerScore.playerId, others, courses).index;
    return playedToToday({ round, course, playerScore, indexBefore });
  }, [playerScore, rounds, round, courses, course]);

  const exportData = useMemo(
    () => buildRoundExportData(round, course, players, rounds),
    [round, course, players, rounds]
  );

  const where =
    stats.putts == null && stats.gir == null
      ? "No putts or greens were recorded for this round."
      : `Where strokes went: ${stats.penalties ?? 0} penalty stroke${(stats.penalties ?? 0) === 1 ? "" : "s"}` +
        (stats.threePuttHoles.length ? ` and ${stats.threePuttHoles.length} three-putt-or-worse hole${stats.threePuttHoles.length === 1 ? "" : "s"}` : "") +
        (stats.knownGir ? `. Greens missed: ${stats.greensMissed}.` : ".");

  const shareRound = async () => {
    setBusy(true);
    try {
      const summary = generateRoundTextSummary(exportData);
      const result = await shareTextSummary(summary, `${exportData.courseName} — ${exportData.dateLabel}`);
      if (result === "copied") alert("Copied to clipboard! Paste into WhatsApp or Messages.");
    } catch {
      alert("Could not share this round. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const pdfOrImage = async () => {
    setBusy(true);
    try {
      await downloadRoundPdf(exportData);
    } catch {
      try {
        if (!scorecardRef.current) throw new Error("no card");
        const blob = await captureScorecardImage(scorecardRef.current);
        await shareFile(blob, getRoundExportFilename(exportData, "png"), exportData.courseName);
      } catch {
        alert("Export failed. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const dateLabel = new Date(round.date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div
      className="min-h-screen bg-og-bg text-og-text pb-10"
      data-control="recap"
      data-view-only={showDetails ? "1" : undefined}
    >
      <div className="max-w-xl mx-auto px-4 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold tracking-[2px] text-og-accent-text">
              {round.partial ? "PARTIAL ROUND" : "ROUND COMPLETE"}
            </div>
            <div className="text-sm text-og-muted mt-1">
              {course.name} · {getRoundFormatLabel(course, round)} · {dateLabel}
              {round.scoringMode === "fast" ? " · Fast mode" : round.scoringMode === "detailed" ? " · Detailed" : ""}
            </div>
            {partialTagLabel(round, playerScore?.playerId) && (
              <div className="text-sm font-semibold text-og-live mt-1" data-control="round-partial-tag">
                {partialTagLabel(round, playerScore?.playerId)}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {showDetails && onSaveEdits && !editing && (
              <button
                type="button"
                onClick={() => setConfirmEdit(true)}
                data-control="recap-edit-scores"
                className="h-11 px-3 rounded-xl text-sm font-semibold text-og-accent-text underline underline-offset-2"
              >
                Edit scores
              </button>
            )}
            <button
              type="button"
              onClick={onDone}
              data-control="recap-done"
              className="h-11 px-4 rounded-xl border-2 border-og-border text-sm font-bold"
            >
              Done
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-3xl border-2 border-og-accent-line bg-og-raised px-4 py-4 flex items-end justify-between">
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-og-muted inline-flex items-center gap-0.5">
              GROSS SCORE
              <StatHelp stat="gross" label="Gross" />
            </div>
            <div className="text-6xl font-extrabold tabular-nums text-og-accent-text leading-none" data-control="recap-gross">
              {total || "—"}
            </div>
          </div>
          <div className="text-right">
            <div className={`text-2xl font-bold tabular-nums ${vsPar > 0 ? "text-og-danger" : vsPar < 0 ? "text-og-success" : "text-og-accent-text"}`}>
              {formatVsPar(vsPar)}
            </div>
            {(round.tee?.indexAtStart ?? player?.handicap) != null && (
              <div className="mt-2 inline-flex items-center text-xs font-semibold px-2 py-1 rounded-full border border-og-accent-line text-og-accent-text" data-control="recap-index">
                Your OG Index {round.tee?.indexAtStart ?? player?.handicap}
                <StatHelp stat="ogIndex" label="Your OG Index" />
              </div>
            )}
            {playedTo && (
              <div className="mt-1 text-[11px] font-semibold text-og-muted" data-control="recap-played-to">
                Played to ~{playedTo.value.toFixed(1)} today
                <span className="block font-medium">{playedTo.caption}</span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatTile
            label="PUTTS"
            help="putts"
            value={stats.putts == null ? "—" : String(stats.putts)}
            sub={stats.puttsHoles ? `${(stats.putts! / stats.puttsHoles).toFixed(1)} per hole` : undefined}
          />
          <StatTile
            label="GREENS"
            help="greens"
            value={stats.gir ? `${stats.gir.num}/${stats.gir.den}` : "—"}
            sub={stats.gir ? `${stats.gir.pct}%` : undefined}
          />
          <StatTile
            label="FAIRWAYS"
            help="fairways"
            value={stats.fir ? `${stats.fir.num}/${stats.fir.den}` : "—"}
            sub={
              stats.fir
                ? `${stats.fir.pct}%${stats.firMisses ? ` · ${stats.firMisses}` : ""}`
                : undefined
            }
          />
          <StatTile
            label="SCRAMBLE"
            help="scramble"
            value={stats.scramble ? `${stats.scramble.num}/${stats.scramble.den}` : "—"}
            sub={stats.scramble ? "par saved" : undefined}
          />
          <StatTile
            label="PENALTIES"
            help="penalties"
            value={stats.penalties == null ? "—" : String(stats.penalties)}
            sub={stats.penaltyHoles.length ? `holes ${stats.penaltyHoles.join(", ")}` : undefined}
          />
          <StatTile
            label="NET"
            help="net"
            value={figures.net == null ? "—" : String(figures.net)}
            sub={figures.courseHandicap == null ? undefined : `CH ${figures.courseHandicap}`}
          />
          <StatTile
            label="HANDICAP SCORE"
            help="handicapScore"
            value={figures.handicapScore == null ? "—" : String(figures.handicapScore)}
            sub="adjusted"
          />
        </div>

        <div className="mt-3 rounded-2xl border border-og-border bg-og-surface p-3">
          <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-og-muted mb-2">
            <span>SCORECARD</span>
          </div>
          {[front, back].filter((g) => g.length > 0).map((group, gi) => (
            <div key={gi} className="grid grid-cols-9 gap-1 mb-2">
              {group.map((h) => (
                <div key={h.number} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-og-muted">{h.number}</span>
                  <MarkedScore score={scoreOn(h.number)} par={h.par} size={22} />
                </div>
              ))}
            </div>
          ))}
          <div className="flex justify-between text-xs font-semibold text-og-muted px-1">
            {front.length > 0 && <span>Out {sum(front)}</span>}
            {back.length > 0 && <span>In {sum(back)}</span>}
            <span>Total {total}</span>
          </div>
        </div>

        <div className="mt-3 rounded-2xl border border-og-border bg-og-raised px-3 py-3 text-sm">{where}</div>

        {editing && playerScore && onSaveEdits && (
          <FinishedRoundEditor
            round={round}
            course={course}
            playerScore={playerScore}
            onCancel={() => setEditing(false)}
            onSave={(edits) => {
              onSaveEdits(edits);
              setEditing(false);
            }}
          />
        )}

        {showDetails && playerScore && !editing && (
          <div className="mt-3 rounded-2xl border border-og-border bg-og-surface p-3" data-control="recap-details">
            <div className="text-[11px] font-semibold tracking-wider text-og-muted mb-2">DETAILS</div>
            {detailsNote && (
              <div className="text-sm text-og-text tabular-nums mb-2" data-control="round-whs">
                {detailsNote}
              </div>
            )}
            {round.tee && (
              <div className="text-sm text-og-muted flex items-center gap-1.5 mb-2" data-control="round-tee">
                <span
                  className="inline-block w-3 h-3 rounded-full border border-og-border"
                  style={{ backgroundColor: round.tee.color }}
                  aria-hidden="true"
                />
                {formatTeeLabel(round.tee)}
              </div>
            )}
            <RoundHoleDetail round={round} course={course} playerScore={playerScore} />
          </div>
        )}

        <button
          type="button"
          onClick={shareRound}
          disabled={busy}
          data-control="recap-share"
          className="mt-4 w-full h-14 rounded-2xl bg-og-accent text-og-on-accent text-lg font-bold disabled:opacity-50"
        >
          Share round
        </button>
        <button
          type="button"
          onClick={pdfOrImage}
          disabled={busy}
          data-control="recap-pdf"
          className="mt-2 w-full h-12 rounded-2xl border-2 border-og-accent-line text-og-accent-text font-bold"
        >
          PDF / Image
        </button>
      </div>
      <div ref={scorecardRef} aria-hidden="true" className="fixed left-[-10000px] top-0 pointer-events-none">
        <RoundScorecard data={exportData} />
      </div>
      {confirmEdit && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center" data-control="recap-edit-confirm">
          <div className="w-full max-w-md rounded-3xl border border-og-border bg-og-raised p-5">
            <p className="text-base font-semibold">Edit this finished round? Your stats and OG Index will update.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmEdit(false)}
                data-control="recap-edit-confirm-cancel"
                className="h-12 rounded-2xl border-2 border-og-border font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmEdit(false);
                  setEditing(true);
                }}
                data-control="recap-edit-confirm-edit"
                className="h-12 rounded-2xl bg-og-accent text-og-on-accent font-bold"
              >
                Edit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
