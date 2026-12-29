/**
 * Satellite tiles. Default is Esri World Imagery with no API key (works for
 * personal / low-volume setup). Production should set an ArcGIS Location
 * Platform key. Override the URL entirely with NEXT_PUBLIC_MAP_TILE_URL.
 *
 * Esri tile URLs use {z}/{y}/{x} (row before column).
 */

export const DEFAULT_ESRI_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export const ESRI_KEYED_TILE_URL =
  "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export const DEFAULT_ESRI_ATTRIBUTION =
  "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community";

export interface MapTileConfig {
  url: string;
  attribution: string;
  maxZoom: number;
}

export function mapTileConfig(
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {}
): MapTileConfig {
  const customUrl = env.NEXT_PUBLIC_MAP_TILE_URL?.trim();
  const key = env.NEXT_PUBLIC_MAP_API_KEY?.trim();
  const attribution = env.NEXT_PUBLIC_MAP_ATTRIBUTION?.trim() || DEFAULT_ESRI_ATTRIBUTION;
  if (customUrl) {
    const url = key && customUrl.includes("{key}") ? customUrl.replaceAll("{key}", encodeURIComponent(key)) : customUrl;
    return { url, attribution, maxZoom: 19 };
  }
  if (key) {
    return {
      url: `${ESRI_KEYED_TILE_URL}?token=${encodeURIComponent(key)}`,
      attribution,
      maxZoom: 19,
    };
  }
  return { url: DEFAULT_ESRI_TILE_URL, attribution, maxZoom: 19 };
}
