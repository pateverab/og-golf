"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { LatLng } from "@/lib/types";
import type { MapMarker, MapViewCommand } from "./SatelliteMapInner";

const SatelliteMapInner = dynamic(() => import("./SatelliteMapInner"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center text-sm text-og-muted" data-control="map-loading">
      Loading map…
    </div>
  ),
});

interface SatelliteMapProps {
  center: LatLng;
  zoom?: number;
  view?: MapViewCommand;
  markers?: MapMarker[];
  onTap?: (point: LatLng) => void;
  onCenterChange?: (point: LatLng) => void;
  className?: string;
}

/** Lazy satellite map. Scoring never waits on this; offline shows a clear message. */
export function SatelliteMap(props: SatelliteMapProps) {
  const [online, setOnline] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (!mounted) {
    return (
      <div className="h-full w-full flex items-center justify-center text-sm text-og-muted">Loading map…</div>
    );
  }

  if (!online) {
    return (
      <div
        className="h-full w-full flex flex-col items-center justify-center gap-2 px-6 text-center bg-og-raised"
        data-control="map-offline"
      >
        <div className="text-lg font-semibold">Map needs internet</div>
        <p className="text-sm text-og-muted">Scoring still works offline. Reconnect to see satellite imagery.</p>
      </div>
    );
  }

  return <SatelliteMapInner {...props} />;
}
