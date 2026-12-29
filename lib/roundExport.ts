import {
  getPlayerHoleBreakdown,
  getRoundFormatLabel,
  getScoreVsParForPlayerInRound,
  getTotalScoreForPlayerInRound,
} from "./calculations";
import { recapStats } from "./scoring";
import { computeWhsForPlayer, playedToToday, recapNetFigures } from "./whs";
import type { Course, Player, Round } from "./types";
import {
  isCircleMark,
  markRingCount,
  scoreMark,
} from "./scoreMarks";

export interface RoundExportSummary {
  putts: string;
  puttsPerHole: string | null;
  puttsByHole: string | null;
  greens: string;
  fairways: string;
  misses: string | null;
  scramble: string;
  penalties: string;
  net: string;
  handicapScore: string;
  greensPct: string | null;
  fairwaysPct: string | null;
}

export interface RoundExportPlayer {
  name: string;
  nickname?: string;
  total: number;
  vsPar: number;
  holes: Array<{ number: number; par: number; score: number | null; vsPar: number | null }>;
  frontTotal: number;
  backTotal: number;
  summary: RoundExportSummary;
  ogIndex: number | null;
  playedTo: string | null;
  playedToCaption: string | null;
  where: string;
}

export function formatExportSummaryLines(summary: RoundExportSummary): string[] {
  const lines = [
    `Putts: ${summary.putts}${summary.puttsPerHole ? ` (${summary.puttsPerHole} per hole)` : ""}`,
  ];
  if (summary.puttsByHole) lines.push(`Putts by hole: ${summary.puttsByHole}`);
  lines.push(`Greens: ${summary.greens}`);
  lines.push(`Fairways: ${summary.fairways}`);
  if (summary.misses) lines.push(summary.misses);
  lines.push(`Scramble: ${summary.scramble}`);
  lines.push(`Penalties: ${summary.penalties}`);
  lines.push(`Net: ${summary.net}`);
  lines.push(`Handicap score: ${summary.handicapScore}`);
  return lines;
}

export interface RoundExportData {
  courseName: string;
  courseLocation: string;
  dateLabel: string;
  formatLabel: string;
  modeLabel: string | null;
  partial: boolean;
  players: RoundExportPlayer[];
}

function formatVsPar(vsPar: number): string {
  if (vsPar === 0) return "E";
  return vsPar > 0 ? `+${vsPar}` : String(vsPar);
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function buildRoundExportData(
  round: Round,
  course: Course,
  players: Player[],
  rounds: Round[] = []
): RoundExportData {
  const roundConfig = {
    roundLength: round.roundLength,
    nineSide: round.nineSide,
    startingHole: round.startingHole,
  };

  const exportPlayers = round.playerScores
    .map((playerScore) => {
      const player = players.find((p) => p.id === playerScore.playerId);
      if (!player) return null;

      const breakdown = getPlayerHoleBreakdown(playerScore, course, roundConfig);
      const frontHoles = breakdown.filter((h) => h.holeNumber <= 9);
      const backHoles = breakdown.filter((h) => h.holeNumber > 9);

      const sumScores = (holes: typeof breakdown) =>
        holes.reduce((sum, h) => sum + (h.score ?? 0), 0);

      const stats = recapStats(playerScore.details, playerScore.scores, course);
      const figures = recapNetFigures({ round, course, playerScore });
      const others = rounds.filter((r) => r.id !== round.id);
      const indexBefore = rounds.length
        ? computeWhsForPlayer(playerScore.playerId, others, [course]).index
        : null;
      const playedTo = playedToToday({ round, course, playerScore, indexBefore });
      const where =
        stats.putts == null && stats.gir == null
          ? "No putts or greens were recorded for this round."
          : `Where strokes went: ${stats.penalties ?? 0} penalty stroke${(stats.penalties ?? 0) === 1 ? "" : "s"}` +
            (stats.threePuttHoles.length ? ` and ${stats.threePuttHoles.length} three-putt-or-worse hole${stats.threePuttHoles.length === 1 ? "" : "s"}` : "") +
            (stats.knownGir ? `. Greens missed: ${stats.greensMissed}.` : ".");
      const puttsByHole = (playerScore.details ?? [])
        .filter((d) => d.putts != null)
        .sort((a, b) => a.holeNumber - b.holeNumber)
        .map((d) => `${d.holeNumber}:${d.putts}`)
        .join(" ");

      return {
        name: player.name,
        nickname: player.nickname,
        total: getTotalScoreForPlayerInRound(playerScore, course),
        vsPar: getScoreVsParForPlayerInRound(playerScore, course),
        holes: breakdown.map((h) => ({
          number: h.holeNumber,
          par: h.par,
          score: h.score,
          vsPar: h.vsPar,
        })),
        frontTotal: sumScores(frontHoles),
        backTotal: sumScores(backHoles),
        summary: {
          putts: stats.putts == null ? "—" : String(stats.putts),
          puttsPerHole: stats.puttsHoles ? (stats.putts! / stats.puttsHoles).toFixed(1) : null,
          puttsByHole: puttsByHole || null,
          greens: stats.gir ? `${stats.gir.num}/${stats.gir.den} (${stats.gir.pct}%)` : "—",
          fairways: stats.fir ? `${stats.fir.num}/${stats.fir.den} (${stats.fir.pct}%)` : "—",
          misses: stats.firMisses,
          scramble: stats.scramble ? `${stats.scramble.num}/${stats.scramble.den}` : "—",
          penalties: stats.penalties == null ? "—" : String(stats.penalties),
          net: figures.net == null ? "—" : String(figures.net),
          handicapScore: figures.handicapScore == null ? "—" : String(figures.handicapScore),
          greensPct: stats.gir ? `${stats.gir.pct}%` : null,
          fairwaysPct: stats.fir ? `${stats.fir.pct}%` : null,
        },
        ogIndex: round.tee?.indexAtStart ?? player.handicap ?? null,
        playedTo: playedTo ? playedTo.value.toFixed(1) : null,
        playedToCaption: playedTo?.caption ?? null,
        where,
      };
    })
    .filter((entry) => entry !== null)
    .sort((a, b) => a.total - b.total || a.vsPar - b.vsPar);

  return {
    courseName: course.name,
    courseLocation: course.location,
    dateLabel: new Date(round.date).toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    formatLabel: getRoundFormatLabel(course, roundConfig),
    modeLabel: round.scoringMode === "fast" ? "Fast mode" : round.scoringMode === "detailed" ? "Detailed" : null,
    partial: round.partial === true,
    players: exportPlayers,
  };
}

export function generateRoundTextSummary(data: RoundExportData): string {
  const lines: string[] = [
    "⛳ OG GOLF — ROUND SUMMARY",
    "",
    `📍 ${data.courseName}`,
    `   ${data.courseLocation}`,
    `📅 ${data.dateLabel}`,
    `🏌️ ${data.formatLabel}`,
    "",
    "━━━━━━━━━━━━━━━━━━━━",
    "LEADERBOARD",
    "━━━━━━━━━━━━━━━━━━━━",
  ];

  data.players.forEach((player, index) => {
    const rank = index + 1;
    const medal = rank === 1 ? "🥇 " : rank === 2 ? "🥈 " : rank === 3 ? "🥉 " : `${rank}. `;
    const label = player.nickname ? `${player.name} (${player.nickname})` : player.name;
    lines.push(`${medal}${label} — ${player.total} (${formatVsPar(player.vsPar)})`);
  });

  lines.push("", "━━━━━━━━━━━━━━━━━━━━", "SCORECARDS", "━━━━━━━━━━━━━━━━━━━━");

  for (const player of data.players) {
    const label = player.nickname ? `${player.name} (${player.nickname})` : player.name;
    lines.push("", `${label} — ${player.total} (${formatVsPar(player.vsPar)})`);

    const is18 = player.holes.length > 9;
    if (is18) {
      const front = player.holes.filter((h) => h.number <= 9);
      const back = player.holes.filter((h) => h.number > 9);
      const fmt = (holes: typeof front) =>
        holes.map((h) => (h.score !== null ? String(h.score) : "—")).join("·");

      lines.push(`Front 9: ${player.frontTotal}  |  Back 9: ${player.backTotal}`);
      lines.push(`  ${fmt(front)}`);
      lines.push(`  ${fmt(back)}`);
    } else {
      for (const hole of player.holes) {
        const score = hole.score !== null ? String(hole.score) : "—";
        const vs = hole.vsPar !== null ? formatVsPar(hole.vsPar) : "—";
        lines.push(`  #${hole.number}  Par ${hole.par}  →  ${score} (${vs})`);
      }
    }
  }

  lines.push("", "— Tracked with OG Golf");
  return lines.join("\n");
}

/**
 * Copy text to the clipboard.
 * Prefers navigator.clipboard; falls back to execCommand for iOS Safari
 * over HTTP / denied permission (common on LAN and some PWA contexts).
 */
export async function copyTextToClipboard(text: string): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through — iOS often rejects Clipboard API outside HTTPS or without gesture trust.
    }
  }

  if (typeof document === "undefined") {
    throw new Error("Clipboard is unavailable");
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.setAttribute("aria-hidden", "true");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);

  const selection = document.getSelection();
  const priorRange =
    selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  let ok = false;
  try {
    ok = document.execCommand("copy");
  } finally {
    textarea.remove();
    if (selection) {
      selection.removeAllRanges();
      if (priorRange) selection.addRange(priorRange);
    }
  }

  if (!ok) {
    throw new Error("Clipboard is unavailable");
  }
}

/**
 * Share round text: native share sheet when available (iPhone), else clipboard.
 * Returns "shared" | "copied". AbortError (user cancel) counts as "shared"
 * so callers do not show a false clipboard error.
 */
export async function shareTextSummary(
  text: string,
  title: string
): Promise<"shared" | "copied"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    const data: ShareData = { title, text };
    try {
      if (!navigator.canShare || navigator.canShare({ text })) {
        await navigator.share(data);
        return "shared";
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "shared";
      }
      // Fall through to clipboard.
    }
  }

  await copyTextToClipboard(text);
  return "copied";
}

export function getRoundExportFilename(data: RoundExportData, extension: string): string {
  const datePart = data.dateLabel.replace(/,/g, "").split(" ").slice(-3).join("-");
  const ext = extension.replace(/^\./, "").toLowerCase() || "bin";
  return `og-golf-${slugify(data.courseName)}-${slugify(datePart)}.${ext}`;
}

function ensurePdfFilename(filename: string): string {
  return filename.toLowerCase().endsWith(".pdf") ? filename : `${filename}.pdf`;
}

function pdfBlobFromDoc(doc: import("jspdf").jsPDF): Blob {
  // Explicit MIME — Safari/iOS often treats bare doc.output("blob") as octet-stream / extensionless.
  return new Blob([doc.output("arraybuffer")], { type: "application/pdf" });
}

/** Helvetica / WinAnsi cannot draw these glyphs; keep PDF strings printable. */
export function pdfSafe(text: string): string {
  return text
    .replace(/[—–]/g, "-")
    .replace(/·/g, "|")
    .replace(/[✓✔]/g, "")
    .replace(/ⓘ/g, "")
    .replace(/[○●]/g, "")
    .replace(/[□■]/g, "");
}

function drawScoreMarkAt(
  doc: import("jspdf").jsPDF,
  cx: number,
  cy: number,
  vsPar: number | null,
  maxR: number
): void {
  const kind = scoreMark(vsPar);
  const rings = markRingCount(kind);
  if (rings === 0 || maxR < 4) return;
  const under = isCircleMark(kind);
  doc.setDrawColor(under ? 15 : 139, under ? 61 : 41, under ? 36 : 66);
  doc.setLineWidth(0.9);
  for (let i = 0; i < rings; i++) {
    const r = maxR - i * 2.2;
    if (r < 3) break;
    if (under) doc.circle(cx, cy, r, "S");
    else doc.rect(cx - r, cy - r, r * 2, r * 2, "S");
  }
}

function drawMarkedScore(
  doc: import("jspdf").jsPDF,
  x: number,
  y: number,
  w: number,
  score: number | null,
  vsPar: number | null
): void {
  const cx = x + w / 2;
  const cy = y + 11;
  doc.setTextColor(5, 27, 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(score == null ? "-" : String(score), cx, cy + 3, { align: "center" });
  if (score != null) drawScoreMarkAt(doc, cx, cy, vsPar, 10);
}

function drawPdfLegend(doc: import("jspdf").jsPDF, x: number, y: number): void {
  const items: Array<{ vsPar: number; label: string }> = [
    { vsPar: -1, label: "birdie" },
    { vsPar: -2, label: "eagle" },
    { vsPar: 1, label: "bogey" },
    { vsPar: 2, label: "double+" },
  ];
  let cursor = x;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(90, 107, 98);
  for (const item of items) {
    drawScoreMarkAt(doc, cursor + 7, y - 2, item.vsPar, 6);
    doc.text(item.label, cursor + 16, y);
    cursor += 16 + doc.getTextWidth(item.label) + 14;
  }
}

export async function generateRoundPdf(data: RoundExportData): Promise<Blob> {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const gold: [number, number, number] = [197, 163, 111];
  const green: [number, number, number] = [5, 27, 20];
  const muted: [number, number, number] = [90, 107, 98];
  const cream: [number, number, number] = [250, 247, 238];
  const player = data.players[0];

  doc.setFillColor(...cream);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
  doc.setFillColor(...green);
  doc.rect(0, 0, pageWidth, 64, "F");
  doc.setTextColor(...gold);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("OG Golf", margin, 30);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(data.partial ? "Partial round" : "Round complete", margin, 48);

  let y = 88;
  doc.setTextColor(...green);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(pdfSafe(data.courseName), margin, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...muted);
  const meta = pdfSafe([data.formatLabel, data.dateLabel, data.modeLabel].filter(Boolean).join("  |  "));
  doc.text(meta, margin, y);
  y += 22;

  if (player) {
    doc.setFillColor(241, 236, 220);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 78, 10, 10, "F");
    doc.setDrawColor(...gold);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 78, 10, 10, "S");
    doc.setTextColor(...muted);
    doc.setFontSize(9);
    doc.text("GROSS SCORE", margin + 14, y + 18);
    doc.setTextColor(...green);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(32);
    doc.text(String(player.total || "-"), margin + 14, y + 54);
    doc.setFontSize(16);
    doc.text(formatVsPar(player.vsPar), pageWidth - margin - 14, y + 28, { align: "right" });
    doc.setFontSize(10);
    if (player.ogIndex != null) {
      doc.text(`Your OG Index ${player.ogIndex}`, pageWidth - margin - 14, y + 46, { align: "right" });
    }
    if (player.playedTo) {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...muted);
      doc.text(`Played to ~${player.playedTo} today`, pageWidth - margin - 14, y + 60, { align: "right" });
      if (player.playedToCaption) {
        doc.setFontSize(8);
        doc.text(pdfSafe(player.playedToCaption), pageWidth - margin - 14, y + 72, { align: "right" });
      }
    }
    y += 94;

    const tiles: Array<[string, string, string | null]> = [
      ["PUTTS", pdfSafe(player.summary.putts), player.summary.puttsPerHole ? `${player.summary.puttsPerHole} per hole` : null],
      ["GREENS", pdfSafe(player.summary.greens.split(" ")[0]), player.summary.greensPct],
      ["FAIRWAYS", pdfSafe(player.summary.fairways.split(" ")[0]), pdfSafe([player.summary.fairwaysPct, player.summary.misses].filter(Boolean).join(" | ")) || null],
      ["SCRAMBLE", pdfSafe(player.summary.scramble), player.summary.scramble === "—" || player.summary.scramble === "-" ? null : "par saved"],
      ["PENALTIES", pdfSafe(player.summary.penalties), null],
      ["NET", pdfSafe(player.summary.net), null],
      ["HANDICAP SCORE", pdfSafe(player.summary.handicapScore), "adjusted"],
    ];
    const cols = 4;
    const gap = 8;
    const tileW = (pageWidth - margin * 2 - gap * (cols - 1)) / cols;
    const tileH = 52;
    tiles.forEach((tile, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = margin + col * (tileW + gap);
      const ty = y + row * (tileH + gap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(180, 190, 180);
      doc.roundedRect(x, ty, tileW, tileH, 6, 6, "FD");
      doc.setTextColor(...green);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text(tile[1], x + tileW / 2, ty + 22, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(...muted);
      doc.text(tile[0], x + tileW / 2, ty + 34, { align: "center" });
      if (tile[2]) doc.text(tile[2], x + tileW / 2, ty + 44, { align: "center", maxWidth: tileW - 8 });
    });
    y += Math.ceil(tiles.length / cols) * (tileH + gap) + 8;

    const front = player.holes.filter((h) => h.number <= 9);
    const back = player.holes.filter((h) => h.number > 9);
    doc.setTextColor(...muted);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("SCORECARD", margin, y);
    y += 12;
    const drawNine = (holes: typeof player.holes, label: string, total: number) => {
      if (holes.length === 0) return;
      const cellW = (pageWidth - margin * 2) / (holes.length + 1);
      holes.forEach((h, i) => {
        doc.setTextColor(...muted);
        doc.setFontSize(8);
        doc.text(String(h.number), margin + i * cellW + cellW / 2, y, { align: "center" });
        drawMarkedScore(doc, margin + i * cellW, y + 4, cellW, h.score, h.vsPar);
      });
      doc.setTextColor(...green);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text(label, margin + holes.length * cellW + cellW / 2, y, { align: "center" });
      doc.text(String(total || "-"), margin + holes.length * cellW + cellW / 2, y + 16, { align: "center" });
      y += 32;
    };
    drawNine(front, "OUT", player.frontTotal);
    drawNine(back, "IN", player.backTotal);
    doc.setTextColor(...green);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(`Total ${player.total}`, pageWidth - margin, y, { align: "right" });
    y += 16;
    drawPdfLegend(doc, margin, y);
    y += 18;

    doc.setFillColor(241, 236, 220);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 36, 8, 8, "F");
    doc.setTextColor(...green);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(pdfSafe(player.where), margin + 10, y + 22, { maxWidth: pageWidth - margin * 2 - 20 });
  }

  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text("OG Golf", pageWidth / 2, pageHeight - 20, { align: "center" });

  return pdfBlobFromDoc(doc);
}


export async function captureScorecardImage(element: HTMLElement): Promise<Blob> {
  const { default: html2canvas } = await import("html2canvas");
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: "#ffffff",
    useCORS: true,
    logging: false,
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to create image"));
    }, "image/png");
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const safeName = filename.includes(".") ? filename : `${filename}.bin`;
  const typedBlob =
    blob.type && blob.type !== "application/octet-stream"
      ? blob
      : new Blob([blob], {
          type: safeName.toLowerCase().endsWith(".pdf")
            ? "application/pdf"
            : safeName.toLowerCase().endsWith(".png")
              ? "image/png"
              : blob.type || "application/octet-stream",
        });

  const url = URL.createObjectURL(typedBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeName;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Delay revoke so Safari can start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Build and download a round PDF with an explicit .pdf name (Safari/iOS-friendly). */
export async function downloadRoundPdf(data: RoundExportData): Promise<void> {
  const blob = await generateRoundPdf(data);
  const filename = ensurePdfFilename(getRoundExportFilename(data, "pdf"));

  const isIOS =
    typeof navigator !== "undefined" &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

  if (isIOS && typeof navigator !== "undefined" && navigator.share) {
    const file = new File([blob], filename, { type: "application/pdf" });
    const shareData: ShareData = { files: [file], title: filename };
    if (!navigator.canShare || navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }
  }

  downloadBlob(blob, filename);
}

export async function shareFile(
  blob: Blob,
  filename: string,
  title: string
): Promise<"shared" | "downloaded"> {
  const inferredType = filename.toLowerCase().endsWith(".pdf")
    ? "application/pdf"
    : filename.toLowerCase().endsWith(".png")
      ? "image/png"
      : "application/octet-stream";
  const file = new File([blob], filename, {
    type: blob.type && blob.type !== "application/octet-stream" ? blob.type : inferredType,
  });

  if (typeof navigator !== "undefined" && navigator.share) {
    const shareData: ShareData = { title, files: [file] };
    if (!navigator.canShare || navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return "shared";
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return "shared";
        }
      }
    }
  }

  downloadBlob(blob, filename);
  return "downloaded";
}

export function canShareFiles(): boolean {
  if (typeof navigator === "undefined" || !navigator.share || !navigator.canShare) {
    return false;
  }
  try {
    return navigator.canShare({
      files: [new File([""], "test.pdf", { type: "application/pdf" })],
    });
  } catch {
    return false;
  }
}