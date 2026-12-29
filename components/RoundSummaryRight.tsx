"use client";

import type { Course, Round } from "@/lib/types";
import { getScoreVsParForPlayerInRound, getTotalScoreForPlayerInRound } from "@/lib/calculations";

/** Right-hand side of a round row: Me's score in single-player mode. */
export function RoundSummaryRight({
  round,
  singlePlayer,
  courses,
  meId,
}: {
  round: Round;
  singlePlayer: boolean;
  courses: Course[];
  meId: string | null;
}) {
  if (!singlePlayer) return <>{round.playerScores.length} players</>;
  const c = courses.find((cc) => cc.id === round.courseId);
  const mine = meId ? round.playerScores.find((ps) => ps.playerId === meId) : undefined;
  const others = round.playerScores.length - (mine ? 1 : 0);
  const othersLine =
    others > 0 ? (
      <span className="block text-[11px] text-og-muted" data-control="round-others">
        {mine ? `with ${others} other${others === 1 ? "" : "s"} · read-only` : `${others} player${others === 1 ? "" : "s"} · read-only`}
      </span>
    ) : null;
  if (!mine || !c) {
    return (
      <span data-control="round-my-score">
        <span className="block text-og-muted">{mine ? "—" : "You didn't play"}</span>
        {othersLine}
      </span>
    );
  }
  const total = getTotalScoreForPlayerInRound(mine, c);
  const vs = getScoreVsParForPlayerInRound(mine, c);
  return (
    <span data-control="round-my-score">
      <span className="font-semibold tabular-nums text-og-text">{total || "—"}</span>
      {total > 0 && (
        <span className={`ml-1.5 font-medium ${vs < 0 ? "text-og-success" : vs > 0 ? "text-og-danger" : ""}`}>
          {vs === 0 ? "E" : vs > 0 ? `+${vs}` : vs}
        </span>
      )}
      {othersLine}
    </span>
  );
}
