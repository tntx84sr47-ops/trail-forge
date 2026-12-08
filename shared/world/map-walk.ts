/**
 * WORLD W22 (S-415d853) — child mode: a tap on the world map walks the child there.
 * Pure helpers shared by the v2 map panel and its tests: the map square maps the world square
 * [-half, half]² (half = the largest |bound|) onto `side` CSS pixels, so a tap converts back with x = px / k − half.
 */
export interface MapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Half size of the square the map draws (same rule as map-v2 geometry()). */
export function mapHalf(b: MapBounds): number {
  return Math.max(b.maxX, -b.minX, b.maxZ, -b.minZ);
}

/**
 * World point under a tap at (px, py) CSS pixels from the map square's top-left corner, or null outside the square.
 * The point is clamped into the play bounds (a tap on the frame edge walks to the edge, never past it).
 */
export function mapTapToWorld(b: MapBounds, side: number, px: number, py: number): { x: number; z: number } | null {
  if (!(side > 0) || !Number.isFinite(px) || !Number.isFinite(py) || px < 0 || py < 0 || px > side || py > side) return null;
  const half = mapHalf(b);
  const k = side / (2 * half);
  const x = Math.min(b.maxX, Math.max(b.minX, px / k - half));
  const z = Math.min(b.maxZ, Math.max(b.minZ, py / k - half));
  return { x, z };
}

/** A tap closer than this to the walker is ignored (create-game's walkTo ignores < 0.8 m; on the map that is a misfire). */
export const MAP_WALK_MIN = 3;

/** Whether a map tap should start a walk: child mode only, world v2 only, a real distance away. */
export function mapWalkAllowed(st: { childMode?: boolean; worldV?: number }, from: { x: number; z: number }, to: { x: number; z: number }): boolean {
  return !!st.childMode && st.worldV === 2 && Math.hypot(to.x - from.x, to.z - from.z) >= MAP_WALK_MIN;
}
