/** Ignore map clicks that are really the end of a pan or pinch. */
export const MAP_TAP_MOVE_PX = 12;
export const MAP_TAP_MAX_MS = 500;

export interface MapTapGesture {
  startedAt: number;
  startX: number;
  startY: number;
  moved: boolean;
  pinched: boolean;
}

export function startMapTap(x: number, y: number, now = Date.now()): MapTapGesture {
  return { startedAt: now, startX: x, startY: y, moved: false, pinched: false };
}

export function moveMapTap(g: MapTapGesture, x: number, y: number, touchCount: number): MapTapGesture {
  const dx = x - g.startX;
  const dy = y - g.startY;
  const moved = g.moved || touchCount > 1 || Math.hypot(dx, dy) > MAP_TAP_MOVE_PX;
  return { ...g, moved, pinched: g.pinched || touchCount > 1 };
}

export function isShortMapTap(g: MapTapGesture | null, now = Date.now()): boolean {
  if (!g || g.moved || g.pinched) return false;
  return now - g.startedAt <= MAP_TAP_MAX_MS;
}
