"use client";

import { useEffect, useRef, useState } from "react";
import type { LatLng } from "@/lib/types";

export interface GpsFix extends LatLng {
  accuracyM: number;
  ts: number;
}

/**
 * Live GPS while `active` is true. Uses watchPosition only; never starts at
 * app launch. Stops on pause / background / unmount. No background tracking.
 */
export function useHoleGps(active: boolean): {
  fix: GpsFix | null;
  error: string | null;
  watching: boolean;
} {
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [watching, setWatching] = useState(false);
  const watchId = useRef<number | null>(null);

  useEffect(() => {
    if (!active) {
      if (watchId.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }
      setWatching(false);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("GPS is not available on this phone.");
      return;
    }

    const start = () => {
      if (document.visibilityState === "hidden") return;
      if (watchId.current != null) return;
      setWatching(true);
      watchId.current = navigator.geolocation.watchPosition(
        (pos) => {
          setError(null);
          setFix({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyM: pos.coords.accuracy,
            ts: pos.timestamp,
          });
        },
        (err) => {
          setError(err.code === err.PERMISSION_DENIED ? "Location permission is off." : "Could not read GPS.");
        },
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
      );
    };

    const stop = () => {
      if (watchId.current != null) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }
      setWatching(false);
    };

    const onVis = () => {
      if (document.visibilityState === "hidden") stop();
      else start();
    };

    start();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [active]);

  return { fix, error, watching };
}

export function requestYardagePermission(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => resolve(true),
      () => resolve(false),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}
