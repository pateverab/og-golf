/**
 * Satellite tiles. Default is Esri World Imagery with no API key (works for
 * personal / low-volume setup). Production should set an ArcGIS Location
 * Platform key. Override the URL entirely with NEXT_PUBLIC_MAP_TILE_URL.
 *
 * Esri tile URLs use {z}/{y}/{x} (row before column).
 *
 * Quito World Imagery serves real tiles through z19. z20+ returns Esri's
 * "Map data not yet available" placeholder, so Leaflet overzooms z19 up to
 * maxZoom 22 instead of stopping.
 */

export const DEFAULT_ESRI_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export const ESRI_KEYED_TILE_URL =
  "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export const DEFAULT_ESRI_ATTRIBUTION =
  "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community";

export const ESRI_MAX_NATIVE_ZOOM = 19;
export const MAP_MAX_ZOOM = 22;

export interface MapTileConfig {
  url: string;
  attribution: string;
  maxNativeZoom: number;
  maxZoom: number;
}

export function mapTileConfig(
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {}
): MapTileConfig {
  const customUrl = env.NEXT_PUBLIC_MAP_TILE_URL?.trim();
  const key = env.NEXT_PUBLIC_MAP_API_KEY?.trim();
  const attribution = env.NEXT_PUBLIC_MAP_ATTRIBUTION?.trim() || DEFAULT_ESRI_ATTRIBUTION;
  const zooms = { maxNativeZoom: ESRI_MAX_NATIVE_ZOOM, maxZoom: MAP_MAX_ZOOM };
  if (customUrl) {
    const url = key && customUrl.includes("{key}") ? customUrl.replaceAll("{key}", encodeURIComponent(key)) : customUrl;
    return { url, attribution, ...zooms };
  }
  if (key) {
    return {
      url: `${ESRI_KEYED_TILE_URL}?token=${encodeURIComponent(key)}`,
      attribution,
      ...zooms,
    };
  }
  return { url: DEFAULT_ESRI_TILE_URL, attribution, ...zooms };
}
