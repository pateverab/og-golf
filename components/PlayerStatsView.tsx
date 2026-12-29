"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import type { Player, Round, Course } from "@/lib/types";
import { getPlayerStats } from "@/lib/calculations";
import {
  coverageLabel,
  defaultScoringLength,
  holeDetailStats,
  lengthScoringStats,
  type ScoringLength,
} from "@/lib/stats";
import { OG_INDEX_LABEL, computeWhsForPlayer, countingRecords, indexPairLabel } from "@/lib/whs";
import { resolveTheme } from "@/lib/theme";
import { optionPillClass } from "@/lib/selectable";
import { StatHelp } from "@/components/StatHelp";
import type { StatHelpKey } from "@/lib/statHelp";

/** rgb()/rgba() string for an og-* theme token (see app/globals.css). */
function themeColor(varName: string, alpha = 1): string {
  if (typeof document === "undefined") return "currentColor";
  const channels = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!channels) return "currentColor";
  return alpha < 1 ? `rgb(${channels} / ${alpha})` : `rgb(${channels})`;
}

interface PlayerStatsViewProps {
  players: Player[];
  rounds: Round[];
  courses: Course[];
  onLoadTestData?: () => void;
  testDataLoaded?: boolean;
  title?: string;
}

function formatVsPar(vsPar: number): string {
  if (vsPar === 0) return "E";
  return vsPar > 0 ? `+${vsPar}` : String(vsPar);
}

function StatTile({
  label,
  value,
  sub,
  control,
  tone,
  help,
}: {
  label: string;
  value: string;
  sub?: string;
  control?: string;
  tone?: "success" | "danger";
  help?: StatHelpKey;
}) {
  const valueClass =
    tone === "success" ? "text-og-success" : tone === "danger" ? "text-og-danger" : "text-og-text";
  return (
    <div className="golf-card rounded-2xl p-4" data-control={control}>
      <div className="text-[10px] uppercase tracking-wider text-og-muted inline-flex items-center gap-0.5">
        {label}
        {help && <StatHelp stat={help} label={label} />}
      </div>
      <div className={`text-2xl font-semibold tabular-nums mt-1 ${valueClass}`}>{value}</div>
      {sub && <div className="text-[10px] text-og-muted mt-1 leading-snug">{sub}</div>}
    </div>
  );
}

export function PlayerStatsView({
  players,
  rounds,
  courses,
  onLoadTestData,
  testDataLoaded = false,
  title = "Player Statistics",
}: PlayerStatsViewProps) {
  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => a.name.localeCompare(b.name)),
    [players]
  );

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const [isDark, setIsDark] = useState(false);
  const [lengthTab, setLengthTab] = useState<ScoringLength>(18);

  useEffect(() => {
    setSelectedPlayerId((prev) => {
      if (prev && sortedPlayers.some((p) => p.id === prev)) return prev;
      return sortedPlayers[0]?.id ?? "";
    });
  }, [sortedPlayers]);

  useEffect(() => {
    const updateTheme = () => setIsDark(resolveTheme() === "dark");
    updateTheme();

    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  const selectedPlayer = sortedPlayers.find((p) => p.id === selectedPlayerId);
  const stats = selectedPlayer ? getPlayerStats(selectedPlayer, rounds, courses) : null;
  const nine = selectedPlayer ? lengthScoringStats(selectedPlayer.id, rounds, courses, 9) : null;
  const eighteen = selectedPlayer ? lengthScoringStats(selectedPlayer.id, rounds, courses, 18) : null;
  const holeStats = selectedPlayer ? holeDetailStats(selectedPlayer.id, rounds, courses) : null;
  const scoring = lengthTab === 9 ? nine : eighteen;

  useEffect(() => {
    if (!nine || !eighteen) return;
    setLengthTab((prev) => {
      if (prev === 9 && nine.rounds === 0 && eighteen.rounds > 0) return 18;
      if (prev === 18 && eighteen.rounds === 0 && nine.rounds > 0) return 9;
      return prev;
    });
  }, [nine, eighteen]);

  useEffect(() => {
    if (!nine || !eighteen) return;
    setLengthTab(defaultScoringLength(nine.rounds, eighteen.rounds));
  }, [selectedPlayerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const whs = selectedPlayer ? computeWhsForPlayer(selectedPlayer.id, rounds, courses) : null;
  const counting = whs ? countingRecords(whs.records) : null;
  const latestCap = whs?.records[whs.records.length - 1]?.capApplied ?? null;
  const courseNameForRound = (roundId: string) =>
    courses.find((c) => c.id === rounds.find((r) => r.id === roundId)?.courseId)?.name ?? "—";

  const chartColors = {
    line: themeColor("--og-accent-line"),
    grid: themeColor("--og-border", isDark ? 0.35 : 0.25),
    axis: themeColor("--og-muted"),
    tooltipBg: themeColor("--og-raised"),
    tooltipBorder: themeColor("--og-border"),
    tooltipText: themeColor("--og-text"),
  };

  if (sortedPlayers.length === 0) {
    return (
      <div>
        <div className="mb-6 px-1">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <p className="text-sm text-og-muted mt-1">
            Track your OG Index (WHS-style, unofficial) and round performance over time. Not an official USGA/R&amp;A Handicap Index.
          </p>
        </div>
        <div className="golf-card rounded-3xl p-10 text-center">
          <p className="text-og-muted mb-6">
            Add players from the Home tab, or load sample data to explore stats, history, and the Live Leaderboard.
          </p>
          {onLoadTestData && (
            <button
              type="button"
              onClick={onLoadTestData}
              disabled={testDataLoaded}
              className="px-6 py-3 rounded-2xl border border-og-accent-line text-og-accent-text font-semibold hover:bg-og-raised transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {testDataLoaded ? "Test Data Loaded" : "Load Test Data"}
            </button>
          )}
        </div>
      </div>
    );
  }

  const scoreTrend = (scoring?.trend ?? []).map((r) => ({
    ...r,
    label: new Date(r.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
  }));

  return (
    <div>
      <div className="mb-6 px-1 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">{title}</h2>
          <p className="text-sm text-og-muted mt-1">
            Track your OG Index (WHS-style, unofficial) and round performance over time. Not an official USGA/R&amp;A Handicap Index.
          </p>
        </div>
        {onLoadTestData && !testDataLoaded && (
          <button
            type="button"
            onClick={onLoadTestData}
            className="shrink-0 px-4 py-2 rounded-xl border border-og-border text-sm text-og-accent-text font-medium hover:bg-og-raised transition"
          >
            Load Test Data
          </button>
        )}
      </div>

      {sortedPlayers.length > 1 && (
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
        {sortedPlayers.map((player) => (
          <button
            key={player.id}
            onClick={() => setSelectedPlayerId(player.id)}
            className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition ${
              selectedPlayerId === player.id
                ? `${optionPillClass(true)} font-semibold border border-og-chip-selected-border`
                : `bg-og-surface ${optionPillClass(false)} border border-og-border`
            }`}
          >
            {player.name}
          </button>
        ))}
      </div>
      )}

      {selectedPlayer && stats && nine && eighteen && holeStats && scoring && (
        <>
          <div className="flex gap-2 mb-4 px-1" data-control="stats-length-tabs">
            {([18, 9] as ScoringLength[]).map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => setLengthTab(len)}
                data-control={len === 18 ? "stats-length-18" : "stats-length-9"}
                className={`flex-1 min-h-11 rounded-full text-sm font-semibold transition ${
                  lengthTab === len
                    ? `${optionPillClass(true)} border border-og-chip-selected-border`
                    : `bg-og-surface ${optionPillClass(false)} border border-og-border`
                }`}
              >
                {len}-hole
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 mb-3">
            <StatTile
              label={`${lengthTab}-hole rounds`}
              value={String(scoring.rounds)}
              control="stats-rounds"
            />
            <StatTile
              label={`${lengthTab}-hole avg`}
              value={scoring.averageScore == null ? "—" : String(scoring.averageScore)}
              sub={scoring.rounds ? coverageLabel(scoring.rounds) : "No complete rounds"}
              control="stats-avg"
            />
            <StatTile
              label="Best"
              value={scoring.bestRound ? String(scoring.bestRound.totalScore) : "—"}
              sub={
                scoring.bestRound
                  ? `${new Date(scoring.bestRound.date).toLocaleDateString()} · ${formatVsPar(scoring.bestRound.scoreVsPar)}`
                  : undefined
              }
              control="stats-best"
              tone="success"
            />
            <StatTile
              label="Worst"
              value={scoring.worstRound ? String(scoring.worstRound.totalScore) : "—"}
              sub={
                scoring.worstRound
                  ? `${new Date(scoring.worstRound.date).toLocaleDateString()} · ${formatVsPar(scoring.worstRound.scoreVsPar)}`
                  : undefined
              }
              control="stats-worst"
              tone="danger"
            />
          </div>
          <p className="text-[11px] text-og-muted px-1 mb-4">
            9-hole and 18-hole scores stay separate. Partial rounds are left out of these averages.
          </p>

          <div className="golf-card rounded-3xl p-5 mb-6" data-control="stats-score-trend">
            <h3 className="text-lg font-semibold">{lengthTab}-hole scoring trend</h3>
            <p className="text-xs text-og-muted mt-0.5 mb-3">
              Last 5 avg {scoring.last5Average ?? "—"} · Last 10 avg {scoring.last10Average ?? "—"}
            </p>
            {scoreTrend.length > 0 ? (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scoreTrend} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: chartColors.axis, fontSize: 11 }}
                      axisLine={{ stroke: chartColors.grid }}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fill: chartColors.axis, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        borderRadius: "12px",
                        fontSize: "13px",
                        color: chartColors.tooltipText,
                      }}
                      formatter={(value) => [value ?? "—", "Gross"]}
                    />
                    <Line
                      type="monotone"
                      dataKey="totalScore"
                      stroke={chartColors.line}
                      strokeWidth={2.5}
                      dot={{ fill: chartColors.line, strokeWidth: 0, r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-24 flex items-center justify-center text-og-muted text-sm">
                Finish a {lengthTab}-hole round to see this trend.
              </div>
            )}
          </div>

          <div className="mb-6" data-control="stats-hole-stats">
            <h3 className="text-lg font-semibold px-1 mb-1">Hole stats</h3>
            <p className="text-xs text-og-muted px-1 mb-3">
              From Fast and Detailed rounds that saved putts, greens, and fairways. Older rounds without that data are left out of each stat.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <StatTile
                label="Putts / round"
                value={holeStats.puttsPerRound == null ? "—" : String(holeStats.puttsPerRound)}
                sub={holeStats.puttsRounds ? coverageLabel(holeStats.puttsRounds) : "No putts saved yet"}
                control="stats-putts-round"
                help="putts"
              />
              <StatTile
                label="Putts / hole"
                value={holeStats.puttsPerHole == null ? "—" : String(holeStats.puttsPerHole)}
                sub={holeStats.puttsHoles ? `${holeStats.puttsHoles} holes` : undefined}
                control="stats-putts-hole"
                help="putts"
              />
              <StatTile
                label="3-putts"
                value={holeStats.puttsHoles ? String(holeStats.threePutts) : "—"}
                sub={
                  holeStats.puttsHoles
                    ? `${holeStats.threePutts} of ${holeStats.puttsHoles} holes · ${coverageLabel(holeStats.puttsRounds)}`
                    : undefined
                }
                control="stats-3putts"
              />
              <StatTile
                label="Greens"
                value={holeStats.gir ? `${holeStats.gir.pct}%` : "—"}
                sub={
                  holeStats.gir
                    ? `${holeStats.gir.num}/${holeStats.gir.den} holes · ${coverageLabel(holeStats.girRounds)}`
                    : "No greens saved yet"
                }
                control="stats-gir"
                help="greens"
              />
              <StatTile
                label="Fairways"
                value={holeStats.fir ? `${holeStats.fir.pct}%` : "—"}
                sub={
                  holeStats.fir
                    ? `${holeStats.fir.num}/${holeStats.fir.den} par 4/5 · ${coverageLabel(holeStats.firRounds)}${
                        holeStats.firMissLeft + holeStats.firMissRight > 0
                          ? ` · Misses: ${holeStats.firMissLeft} left · ${holeStats.firMissRight} right`
                          : ""
                      }`
                    : "No fairways saved yet"
                }
                control="stats-fir"
                help="fairways"
              />
              <StatTile
                label="Scramble"
                value={holeStats.scramble ? `${holeStats.scramble.pct}%` : "—"}
                sub={
                  holeStats.scramble
                    ? `${holeStats.scramble.num}/${holeStats.scramble.den} missed greens · ${coverageLabel(holeStats.scrambleRounds)}`
                    : "Needs missed-green holes"
                }
                control="stats-scramble"
                help="scramble"
              />
              <StatTile
                label="Penalties / round"
                value={holeStats.penaltiesPerRound == null ? "—" : String(holeStats.penaltiesPerRound)}
                sub={holeStats.penaltyRounds ? coverageLabel(holeStats.penaltyRounds) : "No penalties saved yet"}
                control="stats-penalties"
                help="penalties"
              />
              <StatTile
                label="Par 3 avg"
                value={holeStats.par3Average == null ? "—" : String(holeStats.par3Average)}
                sub={holeStats.par3Holes ? `${holeStats.par3Holes} holes` : undefined}
                control="stats-par3"
              />
              <StatTile
                label="Par 4 avg"
                value={holeStats.par4Average == null ? "—" : String(holeStats.par4Average)}
                sub={holeStats.par4Holes ? `${holeStats.par4Holes} holes` : undefined}
                control="stats-par4"
              />
              <StatTile
                label="Par 5 avg"
                value={holeStats.par5Average == null ? "—" : String(holeStats.par5Average)}
                sub={
                  holeStats.parTypeRounds
                    ? `${holeStats.par5Holes} holes · ${coverageLabel(holeStats.parTypeRounds)}`
                    : undefined
                }
                control="stats-par5"
              />
            </div>
          </div>

          <div className="golf-card rounded-3xl p-6 mb-6" data-control="whs-record">
            <h3 className="text-lg font-semibold">Score differentials</h3>
            {whs && counting && whs.records.length > 0 ? (
              <>
                <p className="text-xs text-og-muted mt-0.5 mb-3">
                  Last {counting.recent.length} of 20 ·{" "}
                  {counting.use > 0
                    ? `best ${counting.use} count${counting.adjustment ? ` (${counting.adjustment.toFixed(1)} adjustment)` : ""}`
                    : `${3 - counting.recent.length} more to get an index`}
                  {" · "}
                  <span data-control="whs-low">
                    {whs.lowIndex !== null ? `Low index ${whs.lowIndex.toFixed(1)} (365 days)` : "Low index starts at 20 scores"}
                  </span>
                  {latestCap && (
                    <span data-control="whs-cap" className="text-og-danger"> · {latestCap === "soft" ? "Soft" : "Hard"} cap applied</span>
                  )}
                </p>
                <ul className="divide-y divide-og-divider text-sm">
                  {[...counting.recent].reverse().map((rec) => {
                    const counts = counting.counting.has(rec);
                    return (
                      <li
                        key={rec.roundIds.join("+")}
                        className="py-2 flex items-center justify-between gap-3"
                        data-control="whs-diff-row"
                        data-counts={counts ? "1" : "0"}
                      >
                        <div className="min-w-0">
                          <div className="truncate">{courseNameForRound(rec.roundIds[rec.roundIds.length - 1])}</div>
                          <div className="text-[11px] text-og-muted">
                            {new Date(rec.date).toLocaleDateString()} · {rec.method === "18" ? "18 holes" : rec.method === "9+9" ? "two 9s" : "9 holes + expected"}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`tabular-nums font-semibold ${counts ? "text-og-accent-text" : "text-og-muted"}`}>
                            {rec.differential.toFixed(1)}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${counts ? "bg-og-accent text-og-on-accent" : "text-og-muted"}`}
                          >
                            {counts ? "COUNTS" : "—"}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="text-sm text-og-muted mt-1">
                No WHS-style scores yet. Pick a tee when you start a round; rounds without a tee (legacy) aren&apos;t counted.
              </p>
            )}
          </div>

          <div className="golf-card rounded-3xl p-6">
            <div className="flex items-baseline justify-between mb-4 px-1">
              <div>
                <h3 className="text-lg font-semibold inline-flex items-center gap-0.5">
                  {OG_INDEX_LABEL} history
                  <StatHelp stat="ogIndex" label="OG Index" />
                </h3>
                <p className="text-xs text-og-muted mt-0.5">
                  Current: <span className="font-semibold text-og-accent-text" data-control="stats-index">{selectedPlayer.handicap}</span>
                  <span className="text-og-muted tabular-nums" data-control="stats-index-pair"> · {indexPairLabel(selectedPlayer, whs?.records.length ?? 0)}</span>
                </p>
              </div>
            </div>

            {stats.handicapHistory.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={stats.handicapHistory}
                    margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: chartColors.axis, fontSize: 11 }}
                      axisLine={{ stroke: chartColors.grid }}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fill: chartColors.axis, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <ReferenceLine y={0} stroke={chartColors.grid} strokeDasharray="4 4" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        borderRadius: "12px",
                        fontSize: "13px",
                        color: chartColors.tooltipText,
                      }}
                      formatter={(value, _name, item) => [
                        value ?? "—",
                        (item as { payload?: { source?: string } } | undefined)?.payload?.source === "whs" ? "OG Index (WHS)" : "OG Index (old)",
                      ]}
                      labelFormatter={(_, payload) => {
                        const point = payload?.[0]?.payload;
                        if (!point?.date) return "";
                        return new Date(point.date).toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        });
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="handicap"
                      stroke={chartColors.line}
                      strokeWidth={2.5}
                      dot={{ fill: chartColors.line, strokeWidth: 0, r: 4 }}
                      activeDot={{ r: 6, fill: chartColors.line, stroke: chartColors.tooltipBg, strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center text-og-muted text-sm">
                Complete a round to start tracking OG index history.
              </div>
            )}
          </div>

        </>
      )}
    </div>
  );
}
