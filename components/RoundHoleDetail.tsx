"use client";

import type { Course, PlayerRoundScore, Round } from "@/lib/types";
import { getHolesInPlay } from "@/lib/calculations";
import { firMissLabel } from "@/lib/scoring";

function yn(value: boolean | undefined): string {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "—";
}

function num(value: number | undefined): string {
  return value == null ? "—" : String(value);
}

/** Per-hole putts, FIR, GIR and penalties when the round saved HoleDetail. */
export function RoundHoleDetail({
  round,
  course,
  playerScore,
}: {
  round: Round;
  course: Course;
  playerScore: PlayerRoundScore;
}) {
  const details = playerScore.details ?? [];
  const hasAny = details.some(
    (d) => d.putts != null || d.fir != null || d.gir != null || d.penalties != null
  );
  if (!hasAny) return null;

  const holesInPlay = getHolesInPlay(course, round);
  const rows = holesInPlay.flatMap((holeNumber) => {
    const hole = course.holes.find((h) => h.number === holeNumber);
    const score = playerScore.scores.find((s) => s.holeNumber === holeNumber)?.score;
    if (!hole || score == null) return [];
    const detail = details.find((d) => d.holeNumber === holeNumber);
    return [{ hole, score, detail }];
  });

  if (rows.length === 0) return null;

  return (
    <div className="mt-4" data-control="round-hole-detail">
      <div className="text-xs uppercase tracking-[1.5px] font-semibold text-og-muted mb-2">
        Hole detail
      </div>
      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-og-border text-og-muted text-xs">
              <th className="py-2 text-left font-medium">Hole</th>
              <th className="py-2 text-center font-medium">Par</th>
              <th className="py-2 text-center font-medium">Score</th>
              <th className="py-2 text-center font-medium">Putts</th>
              <th className="py-2 text-center font-medium">FIR</th>
              <th className="py-2 text-center font-medium">GIR</th>
              <th className="py-2 text-center font-medium">Pen</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ hole, score, detail }) => (
              <tr key={hole.number} className="border-b border-og-divider">
                <td className="py-2 font-medium tabular-nums">{hole.number}</td>
                <td className="py-2 text-center tabular-nums">{hole.par}</td>
                <td className="py-2 text-center font-semibold tabular-nums">{score}</td>
                <td className="py-2 text-center tabular-nums" data-control="detail-putts">
                  {num(detail?.putts)}
                </td>
                <td className="py-2 text-center" data-control="detail-fir">
                  {hole.par >= 4 ? firMissLabel(detail) : "—"}
                </td>
                <td className="py-2 text-center" data-control="detail-gir">
                  {yn(detail?.gir)}
                </td>
                <td className="py-2 text-center tabular-nums" data-control="detail-pen">
                  {num(detail?.penalties)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
