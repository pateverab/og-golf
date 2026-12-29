import type { ReactNode } from "react";
import type { RoundExportData } from "@/lib/roundExport";
import {
  SCORE_MARK_LEGEND,
  isCircleMark,
  markRingCount,
  scoreMark,
  type ScoreMarkKind,
} from "@/lib/scoreMarks";

function formatVsPar(vsPar: number): string {
  if (vsPar === 0) return "E";
  return vsPar > 0 ? `+${vsPar}` : String(vsPar);
}

const STROKE_UNDER = "#0f3d24";
const STROKE_OVER = "#8b2942";
const STROKE_GOLD = "#c5a36f";

function markStroke(kind: ScoreMarkKind): string {
  if (isCircleMark(kind)) return STROKE_UNDER;
  if (kind === "bogey" || kind === "double") return STROKE_OVER;
  return STROKE_GOLD;
}

function MarkedScore({ score, vsPar }: { score: number | null; vsPar: number | null }) {
  if (score === null || vsPar === null) return <span style={{ color: "#5a6b62" }}>—</span>;
  const kind = scoreMark(vsPar);
  const rings = markRingCount(kind);
  if (rings === 0) return <span>{score}</span>;
  const circle = isCircleMark(kind);
  const stroke = markStroke(kind);
  let node: ReactNode = (
    <span style={{ fontWeight: 700, fontSize: 11, lineHeight: 1, color: "#051b14" }}>{score}</span>
  );
  for (let i = 0; i < rings; i++) {
    node = (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          border: `1.5px solid ${stroke}`,
          borderRadius: circle ? 999 : 2,
          padding: i === 0 ? "2px 4px" : "1.5px",
        }}
      >
        {node}
      </span>
    );
  }
  return <span style={{ display: "inline-flex", minHeight: 26, alignItems: "center" }}>{node}</span>;
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string | null }) {
  return (
    <div style={{ border: "1px solid #d5ddd6", borderRadius: 12, padding: "10px 8px", textAlign: "center", background: "#fff" }}>
      <div style={{ fontSize: 20, fontWeight: 800, color: "#051b14" }}>{value}</div>
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", color: "#5a6b62", marginTop: 2 }}>{label}</div>
      {sub ? <div style={{ fontSize: 10, color: "#5a6b62", marginTop: 2 }}>{sub}</div> : null}
    </div>
  );
}

export function RoundScorecard({ data }: { data: RoundExportData }) {
  const player = data.players[0];
  const front = player?.holes.filter((h) => h.number <= 9) ?? [];
  const back = player?.holes.filter((h) => h.number > 9) ?? [];

  return (
    <div
      style={{
        width: 720,
        backgroundColor: "#faf7ee",
        color: "#051b14",
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        padding: 28,
        boxSizing: "border-box",
      }}
    >
      <div style={{ backgroundColor: "#051b14", color: "#c5a36f", borderRadius: 16, padding: "16px 20px", marginBottom: 18 }}>
        <div style={{ fontSize: 26, fontWeight: 700 }}>OG Golf</div>
        <div style={{ fontSize: 12, marginTop: 2 }}>{data.partial ? "Partial round" : "Round complete"}</div>
      </div>

      <div style={{ fontSize: 22, fontWeight: 700 }}>{data.courseName}</div>
      <div style={{ fontSize: 13, color: "#5a6b62", marginTop: 4 }}>
        {[data.formatLabel, data.dateLabel, data.modeLabel].filter(Boolean).join(" · ")}
      </div>

      {player && (
        <>
          <div
            style={{
              marginTop: 16,
              border: "2px solid #c5a36f",
              borderRadius: 18,
              padding: 16,
              display: "flex",
              justifyContent: "space-between",
              background: "#f1ecdc",
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#5a6b62" }}>GROSS SCORE</div>
              <div style={{ fontSize: 52, fontWeight: 800, lineHeight: 1, color: "#051b14" }}>{player.total || "—"}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 22, fontWeight: 700 }}>{formatVsPar(player.vsPar)}</div>
              {player.ogIndex != null && (
                <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700 }}>Your OG Index {player.ogIndex}</div>
              )}
              {player.playedTo && (
                <div style={{ marginTop: 4, fontSize: 11, color: "#5a6b62" }}>
                  Played to ~{player.playedTo} today
                  {player.playedToCaption ? <div>{player.playedToCaption}</div> : null}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginTop: 12 }}>
            <Tile label="PUTTS" value={player.summary.putts} sub={player.summary.puttsPerHole ? `${player.summary.puttsPerHole} per hole` : null} />
            <Tile label="GREENS" value={player.summary.greens.split(" ")[0]} sub={player.summary.greensPct} />
            <Tile
              label="FAIRWAYS"
              value={player.summary.fairways.split(" ")[0]}
              sub={[player.summary.fairwaysPct, player.summary.misses].filter(Boolean).join(" · ") || null}
            />
            <Tile label="SCRAMBLE" value={player.summary.scramble} sub={player.summary.scramble === "—" ? null : "par saved"} />
            <Tile label="PENALTIES" value={player.summary.penalties} />
            <Tile label="NET" value={player.summary.net} />
            <Tile label="HANDICAP SCORE" value={player.summary.handicapScore} sub="adjusted" />
          </div>

          {[front, back].filter((g) => g.length > 0).map((group, gi) => (
            <div key={gi} style={{ display: "grid", gridTemplateColumns: `repeat(${group.length}, 1fr)`, gap: 4, marginTop: 14 }}>
              {group.map((h) => (
                <div key={h.number} style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 10, color: "#5a6b62" }}>{h.number}</div>
                  <MarkedScore score={h.score} vsPar={h.vsPar} />
                </div>
              ))}
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 12, fontWeight: 700, color: "#5a6b62" }}>
            {front.length > 0 && <span>Out {player.frontTotal}</span>}
            {back.length > 0 && <span>In {player.backTotal}</span>}
            <span>Total {player.total}</span>
          </div>

          <div style={{ marginTop: 12, background: "#f1ecdc", borderRadius: 12, padding: 12, fontSize: 13 }}>{player.where}</div>
        </>
      )}

      <div style={{ fontSize: 10, color: "#5a6b62", textAlign: "center", marginTop: 16 }}>
        OG Golf · {SCORE_MARK_LEGEND}
      </div>
    </div>
  );
}
