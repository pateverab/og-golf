"use client";

import { useMemo, useState } from "react";
import type { Course, HoleMap, LatLng } from "@/lib/types";
import {
  applyCourseMapPreset,
  courseMapCenter,
  holeMapFor,
  holeSetupView,
  upsertHoleMap,
  withCourseCenter,
} from "@/lib/courseMap";
import { courseMapPresetForName, presetHoleMap } from "@/lib/courseMapPresets";
import { SatelliteMap } from "@/components/SatelliteMap";
import type { MapMarker, MapViewCommand } from "@/components/SatelliteMapInner";

type PlaceMode = "tee" | "green" | "front" | "back";

interface HoleMapSetupProps {
  course: Course;
  onSave: (course: Course) => void;
  onAutosave?: (course: Course) => void;
  onClose: () => void;
}

function draftSignature(course: Course): string {
  return JSON.stringify({ center: course.center ?? null, holeMaps: course.holeMaps ?? [] });
}

export function HoleMapSetup({ course, onSave, onAutosave, onClose }: HoleMapSetupProps) {
  const [draft, setDraft] = useState<Course>(() => applyCourseMapPreset(course));
  const [savedSig, setSavedSig] = useState(() => draftSignature(applyCourseMapPreset(course)));
  const [needsCenter, setNeedsCenter] = useState(!course.center && !courseMapPresetForName(course.name));
  const [liveCenter, setLiveCenter] = useState<LatLng>(courseMapCenter(course));
  const [holeNumber, setHoleNumber] = useState(course.holes[0]?.number ?? 1);
  const [mode, setMode] = useState<PlaceMode>("tee");
  const [view, setView] = useState<MapViewCommand>(() => {
    const start = applyCourseMapPreset(course);
    const camera = holeSetupView(start, course.holes[0]?.number ?? 1, null);
    return { id: 1, center: camera.center, zoom: start.center ? 17 : 15, fit: camera.fit };
  });
  const preset = courseMapPresetForName(draft.name);
  const presetReady = Boolean(preset && preset.holeMaps.length > 0);
  const hole = holeMapFor(draft, holeNumber) ?? { holeNumber };
  const holes = draft.holes.map((h) => h.number);

  const markers: MapMarker[] = useMemo(() => {
    const list: MapMarker[] = [];
    if (hole.tee) list.push({ id: "tee", point: hole.tee, color: "#d8b56f", label: "Tee" });
    if (hole.green) list.push({ id: "green", point: hole.green, color: "#62d596", label: "Center" });
    if (hole.greenFront) list.push({ id: "front", point: hole.greenFront, color: "#7dd3fc", label: "Front" });
    if (hole.greenBack) list.push({ id: "back", point: hole.greenBack, color: "#fca5a5", label: "Back" });
    return list;
  }, [hole]);

  const persist = (next: Course) => {
    onAutosave?.(next);
    setSavedSig(draftSignature(next));
  };

  const place = (point: LatLng) => {
    if (needsCenter) return;
    const nextHole: HoleMap = { ...hole, holeNumber };
    if (mode === "tee") nextHole.tee = point;
    if (mode === "green") nextHole.green = point;
    if (mode === "front") nextHole.greenFront = point;
    if (mode === "back") nextHole.greenBack = point;
    const next = upsertHoleMap(draft, nextHole);
    setDraft(next);
    persist(next);
    if (mode === "tee") setMode("green");
    else if (mode === "green") {
      setMode("front");
      if (nextHole.tee && nextHole.green) {
        setView((v) => ({ id: v.id + 1, center: nextHole.green!, fit: [nextHole.tee!, nextHole.green!] }));
      }
    } else if (mode === "front") setMode("back");
  };

  const saveCenter = () => {
    const next = withCourseCenter(draft, liveCenter);
    setDraft(next);
    persist(next);
    setNeedsCenter(false);
    setView((v) => ({ id: v.id + 1, center: liveCenter }));
  };

  const go = (delta: number) => {
    const i = holes.indexOf(holeNumber);
    const nextNum = holes[i + delta];
    if (!nextNum) return;
    persist(draft);
    const camera = holeSetupView(draft, nextNum, holeNumber);
    setHoleNumber(nextNum);
    setMode("tee");
    setView((v) => ({
      id: v.id + 1,
      center: camera.center,
      fit: camera.fit,
    }));
  };

  const resetHole = () => {
    const presetHole = presetHoleMap(draft.name, holeNumber);
    if (!presetHole) return;
    const next = upsertHoleMap(draft, presetHole);
    setDraft(next);
    persist(next);
    const camera = holeSetupView(next, holeNumber, null);
    setView((v) => ({ id: v.id + 1, center: camera.center, fit: camera.fit }));
    setMode("tee");
  };

  const requestClose = () => {
    if (draftSignature(draft) !== savedSig) {
      if (!window.confirm("Discard changes?")) return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-og-bg text-og-text flex flex-col" data-control="hole-map-setup" data-og-map="1">
      <header className="flex-none px-3 py-2 flex items-center gap-2 border-b border-og-border">
        <button type="button" onClick={requestClose} className="h-11 px-3 rounded-xl border border-og-border font-semibold" data-control="map-setup-close">
          Close
        </button>
        <div className="min-w-0 flex-1">
          <div className="font-semibold truncate">Set up hole map</div>
          <div className="text-xs text-og-muted truncate">{draft.name}</div>
        </div>
        <button
          type="button"
          onClick={() => onSave(draft)}
          data-control="map-setup-save"
          className="h-11 px-3 rounded-xl bg-og-accent text-og-on-accent font-bold"
        >
          Save
        </button>
      </header>

      {needsCenter ? (
        <div className="flex-none px-3 py-2 text-sm" data-control="map-center-prompt">
          Pan and zoom so the course is in the middle, then tap <strong>Use this center</strong>.
        </div>
      ) : (
        <div className="flex-none px-3 py-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => go(-1)} disabled={holes.indexOf(holeNumber) <= 0} className="h-10 px-3 rounded-xl border border-og-border disabled:opacity-40" data-control="map-setup-prev">
              ← Hole
            </button>
            <div className="font-bold tabular-nums" data-control="map-setup-hole">
              Hole {holeNumber}
            </div>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={holes.indexOf(holeNumber) >= holes.length - 1}
              className="h-10 px-3 rounded-xl border border-og-border disabled:opacity-40"
              data-control="map-setup-next"
            >
              Hole →
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ["tee", "Tee", "map-mode-tee"],
                ["green", "Green", "map-mode-green"],
                ["front", "Front", "map-mode-front"],
                ["back", "Back", "map-mode-back"],
              ] as const
            ).map(([id, label, control]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                data-control={control}
                aria-pressed={mode === id}
                className={`h-10 rounded-xl border-2 text-sm font-bold ${
                  mode === id ? "bg-og-accent text-og-on-accent border-og-chip-selected-border" : "border-og-border"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="text-xs text-og-muted">
            Tap the satellite image to place the {mode === "green" ? "green center" : mode}. Front and back are optional.
            {hole.tee ? " Tee set." : " Tee needed."}
            {hole.green ? " Green set." : " Green needed for yardages."}
          </div>
          {presetReady && (
            <div className="flex items-center justify-between gap-2" data-control="map-preset-note">
              <div className="text-xs text-og-muted">Hole map loaded from course data — drag/tap to adjust</div>
              <button
                type="button"
                onClick={resetHole}
                data-control="map-reset-hole"
                className="shrink-0 text-xs font-semibold text-og-accent-text underline underline-offset-2"
              >
                Reset hole to course data
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 min-h-0 relative">
        <SatelliteMap
          center={needsCenter ? liveCenter : view.center}
          zoom={needsCenter ? 15 : 17}
          view={needsCenter ? undefined : view}
          markers={needsCenter ? [] : markers}
          onTap={place}
          onCenterChange={needsCenter ? setLiveCenter : undefined}
        />
      </div>

      {needsCenter && (
        <div className="flex-none p-3">
          <button
            type="button"
            onClick={saveCenter}
            data-control="map-use-center"
            className="w-full h-12 rounded-2xl bg-og-accent text-og-on-accent font-bold"
          >
            Use this center
          </button>
        </div>
      )}
    </div>
  );
}
