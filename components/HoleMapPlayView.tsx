"use client";

import { useMemo, useState } from "react";
import type { Course, LatLng } from "@/lib/types";
import { holeMapFor, courseMapCenter } from "@/lib/courseMap";
import { teePointForHole, yardsBetween } from "@/lib/geo";
import { SatelliteMap } from "@/components/SatelliteMap";
import type { MapMarker } from "@/components/SatelliteMapInner";
import type { GpsFix } from "@/hooks/useHoleGps";

interface HoleMapPlayViewProps {
  course: Course;
  holeNumber: number;
  teeId?: string | null;
  fix: GpsFix | null;
  onClose: () => void;
}

export function HoleMapPlayView({ course, holeNumber, teeId, fix, onClose }: HoleMapPlayViewProps) {
  const hole = holeMapFor(course, holeNumber);
  const tee = teePointForHole(hole, teeId);
  const green = hole?.green ?? null;
  const [tap, setTap] = useState<LatLng | null>(null);

  const markers: MapMarker[] = useMemo(() => {
    const list: MapMarker[] = [];
    if (tee) list.push({ id: "tee", point: tee, color: "#d8b56f", label: "Tee" });
    if (green) list.push({ id: "green", point: green, color: "#62d596", label: "Green" });
    if (hole?.greenFront) list.push({ id: "front", point: hole.greenFront, color: "#7dd3fc", label: "Front" });
    if (hole?.greenBack) list.push({ id: "back", point: hole.greenBack, color: "#fca5a5", label: "Back" });
    if (fix) list.push({ id: "me", point: fix, color: "#60a5fa", label: "You" });
    if (tap) list.push({ id: "tap", point: tap, color: "#f472b6", label: "Tap" });
    return list;
  }, [tee, green, hole, fix, tap]);

  const from = fix ?? tee;
  const youToTap = from && tap ? yardsBetween(from, tap) : null;
  const tapToGreen = tap && green ? yardsBetween(tap, green) : null;
  const center = green ?? tee ?? courseMapCenter(course);

  return (
    <div className="fixed inset-0 z-[70] bg-og-bg text-og-text flex flex-col" data-control="hole-map-play" data-og-map="1">
      <header className="flex-none px-3 py-2 flex items-center gap-2 border-b border-og-border">
        <button type="button" onClick={onClose} className="h-11 px-3 rounded-xl border border-og-border font-semibold" data-control="hole-map-close">
          Close
        </button>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Hole {holeNumber} map</div>
          <div className="text-xs text-og-muted">Tap anywhere for yards</div>
        </div>
      </header>
      <div className="flex-1 min-h-0">
        <SatelliteMap center={center} zoom={17} markers={markers} onTap={setTap} />
      </div>
      <div className="flex-none px-3 py-2 border-t border-og-border text-sm" data-control="hole-map-tap-readout">
        {tap ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
            <span>
              {fix ? "You" : "Tee"} → tap: <strong data-control="tap-from-you">{youToTap ?? "—"}</strong> yd
            </span>
            <span>
              Tap → green: <strong data-control="tap-to-green">{tapToGreen ?? "—"}</strong> yd
            </span>
          </div>
        ) : (
          <span className="text-og-muted">Tap a point on the hole.</span>
        )}
      </div>
    </div>
  );
}
