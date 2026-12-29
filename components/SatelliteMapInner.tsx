"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { LatLng } from "@/lib/types";
import { mapTileConfig } from "@/lib/mapTiles";
import { isShortMapTap, moveMapTap, startMapTap, type MapTapGesture } from "@/lib/mapGesture";

export interface MapMarker {
  id: string;
  point: LatLng;
  color: string;
  label?: string;
}

export interface MapViewCommand {
  id: number;
  center: LatLng;
  zoom?: number;
  fit?: LatLng[];
}

interface SatelliteMapInnerProps {
  center: LatLng;
  zoom?: number;
  view?: MapViewCommand;
  markers?: MapMarker[];
  onTap?: (point: LatLng) => void;
  onCenterChange?: (point: LatLng) => void;
  className?: string;
}

export default function SatelliteMapInner({
  center,
  zoom = 16,
  view,
  markers = [],
  onTap,
  onCenterChange,
  className,
}: SatelliteMapInnerProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onTapRef = useRef(onTap);
  const onCenterRef = useRef(onCenterChange);
  const gestureRef = useRef<MapTapGesture | null>(null);
  const suppressClickRef = useRef(false);
  onTapRef.current = onTap;
  onCenterRef.current = onCenterChange;

  useEffect(() => {
    const el = elRef.current;
    if (!el || mapRef.current) return;
    const tiles = mapTileConfig();
    const map = L.map(el, {
      zoomControl: true,
      attributionControl: true,
      tapTolerance: 15,
      maxZoom: tiles.maxZoom,
      bounceAtZoomLimits: false,
    }).setView([center.lat, center.lng], zoom);
    L.tileLayer(tiles.url, {
      attribution: tiles.attribution,
      maxNativeZoom: tiles.maxNativeZoom,
      maxZoom: tiles.maxZoom,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);

    const pointFromEvent = (e: TouchEvent | PointerEvent | MouseEvent) => {
      if ("touches" in e && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY, n: e.touches.length };
      if ("changedTouches" in e && e.changedTouches[0]) {
        return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY, n: e.touches.length };
      }
      const m = e as MouseEvent;
      return { x: m.clientX, y: m.clientY, n: 1 };
    };

    const onStart = (e: TouchEvent | PointerEvent) => {
      const p = pointFromEvent(e);
      gestureRef.current = startMapTap(p.x, p.y);
      if (p.n > 1 && gestureRef.current) gestureRef.current = { ...gestureRef.current, pinched: true, moved: true };
    };
    const onMove = (e: TouchEvent | PointerEvent) => {
      if (!gestureRef.current) return;
      const p = pointFromEvent(e);
      gestureRef.current = moveMapTap(gestureRef.current, p.x, p.y, p.n);
    };
    const onEnd = () => {
      suppressClickRef.current = !isShortMapTap(gestureRef.current);
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("pointerdown", onStart);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onEnd);

    map.on("dragstart", () => {
      if (gestureRef.current) gestureRef.current = { ...gestureRef.current, moved: true };
      suppressClickRef.current = true;
    });
    map.on("zoomstart", () => {
      if (gestureRef.current) gestureRef.current = { ...gestureRef.current, pinched: true, moved: true };
    });
    map.on("click", (e: L.LeafletMouseEvent) => {
      if (suppressClickRef.current || !isShortMapTap(gestureRef.current ?? startMapTap(0, 0))) {
        suppressClickRef.current = false;
        return;
      }
      onTapRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
    });
    const publish = () => {
      const c = map.getCenter();
      el.dataset.zoom = String(map.getZoom());
      el.dataset.centerLat = c.lat.toFixed(6);
      el.dataset.centerLng = c.lng.toFixed(6);
      onCenterRef.current?.({ lat: c.lat, lng: c.lng });
    };
    map.on("moveend", publish);
    map.on("zoomend", publish);
    mapRef.current = map;
    const resize = () => map.invalidateSize();
    window.setTimeout(() => {
      resize();
      publish();
    }, 50);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("pointerdown", onStart);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onEnd);
      map.remove();
      mapRef.current = null;
    };
    // Map is created once; later camera moves use `view`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !view) return;
    if (view.fit && view.fit.length >= 2) {
      const bounds = L.latLngBounds(view.fit.map((p) => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: map.getZoom(), animate: false });
      return;
    }
    map.setView([view.center.lat, view.center.lng], view.zoom ?? map.getZoom(), { animate: false });
  }, [view?.id]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || view) return;
    const current = map.getCenter();
    if (Math.abs(current.lat - center.lat) > 1e-6 || Math.abs(current.lng - center.lng) > 1e-6) {
      map.setView([center.lat, center.lng], map.getZoom(), { animate: false });
    }
  }, [center.lat, center.lng, view]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const m of markers) {
      const icon = L.divIcon({
        className: "og-map-marker",
        html: `<span style="display:block;width:16px;height:16px;border-radius:999px;background:${m.color};border:2px solid #fff;box-shadow:0 0 0 1px #0008"></span>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      const marker = L.marker([m.point.lat, m.point.lng], { icon, title: m.label, keyboard: false });
      if (m.label) marker.bindTooltip(m.label, { permanent: false, direction: "top" });
      marker.addTo(layer);
    }
  }, [markers]);

  return <div ref={elRef} className={className ?? "h-full w-full"} data-control="sat-map" />;
}
