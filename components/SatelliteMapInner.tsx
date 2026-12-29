"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { LatLng } from "@/lib/types";
import { mapTileConfig } from "@/lib/mapTiles";

export interface MapMarker {
  id: string;
  point: LatLng;
  color: string;
  label?: string;
}

interface SatelliteMapInnerProps {
  center: LatLng;
  zoom?: number;
  markers?: MapMarker[];
  onTap?: (point: LatLng) => void;
  onCenterChange?: (point: LatLng) => void;
  className?: string;
}

export default function SatelliteMapInner({
  center,
  zoom = 16,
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
  onTapRef.current = onTap;
  onCenterRef.current = onCenterChange;

  useEffect(() => {
    const el = elRef.current;
    if (!el || mapRef.current) return;
    const tiles = mapTileConfig();
    const map = L.map(el, {
      zoomControl: true,
      attributionControl: true,
      tapTolerance: 20,
    }).setView([center.lat, center.lng], zoom);
    L.tileLayer(tiles.url, {
      attribution: tiles.attribution,
      maxZoom: tiles.maxZoom,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => {
      onTapRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
    });
    map.on("moveend", () => {
      const c = map.getCenter();
      onCenterRef.current?.({ lat: c.lat, lng: c.lng });
    });
    mapRef.current = map;
    const resize = () => map.invalidateSize();
    window.setTimeout(resize, 50);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      map.remove();
      mapRef.current = null;
    };
    // Map is created once; center updates happen below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const current = map.getCenter();
    if (Math.abs(current.lat - center.lat) > 1e-6 || Math.abs(current.lng - center.lng) > 1e-6) {
      map.setView([center.lat, center.lng], map.getZoom() || zoom);
    }
  }, [center.lat, center.lng, zoom]);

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
