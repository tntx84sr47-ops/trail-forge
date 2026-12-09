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

/** Whether a map tap should start a walk: child mode only (both worlds since W23), a real distance away. */
export function mapWalkAllowed(st: { childMode?: boolean; worldV?: number }, from: { x: number; z: number }, to: { x: number; z: number }): boolean {
  return !!st.childMode && Math.hypot(to.x - from.x, to.z - from.z) >= MAP_WALK_MIN;
}

/** W23: a square map view centred anywhere (the v1 child map frames the villages, camp and lake, not ±800 m). */
export interface MapView {
  cx: number;
  cz: number;
  half: number;
}

/** World point under a tap in a view, or null outside the square. */
export function viewTapToWorld(v: MapView, side: number, px: number, py: number): { x: number; z: number } | null {
  if (!(side > 0) || !(v.half > 0) || !Number.isFinite(px) || !Number.isFinite(py) || px < 0 || py < 0 || px > side || py > side) return null;
  const k = side / (2 * v.half);
  return { x: v.cx - v.half + px / k, z: v.cz - v.half + py / k };
}

/**
 * Square view round a set of discs (villages, camp, the lake), with a margin, at least `minHalf`, kept inside
 * ±`limit` (the play square). Deterministic: the same world always frames the same way.
 */
export function frameView(discs: readonly { x: number; z: number; r: number }[], margin = 70, minHalf = 160, limit = 800): MapView {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const d of discs) {
    x0 = Math.min(x0, d.x - d.r);
    x1 = Math.max(x1, d.x + d.r);
    z0 = Math.min(z0, d.z - d.r);
    z1 = Math.max(z1, d.z + d.r);
  }
  if (!Number.isFinite(x0)) return { cx: 0, cz: 0, half: limit };
  const half = Math.min(limit, Math.max(minHalf, Math.max(x1 - x0, z1 - z0) / 2 + margin));
  const cx = Math.min(limit - half, Math.max(-limit + half, (x0 + x1) / 2));
  const cz = Math.min(limit - half, Math.max(-limit + half, (z0 + z1) / 2));
  return { cx, cz, half };
}

/** A screen rectangle (px) a map label or icon covers. */
export interface MapBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * W34 (S-f7f82dc): where to put a w×h label (its centre) next to a marker at (px, py) so it covers none of `boxes`:
 * below, above, right, left, then twice as far below / above; the first free spot wins, else "below" as before.
 */
/** W65 (S-895ddee): a label that prefers its own spot — kept where it is when it hits nothing, else placeLabel's tries. */
export function placeLabelAt(px: number, py: number, w: number, h: number, boxes: readonly MapBox[], gap = 16): { x: number; y: number } {
  const hit = boxes.some((b) => px - w / 2 < b.x1 && px + w / 2 > b.x0 && py - h / 2 < b.y1 && py + h / 2 > b.y0);
  return hit ? placeLabel(px, py, w, h, boxes, gap) : { x: px, y: py };
}

export function placeLabel(px: number, py: number, w: number, h: number, boxes: readonly MapBox[], gap = 16): { x: number; y: number } {
  const tries: [number, number][] = [
    [0, gap],
    [0, -gap],
    [gap + w / 2, 0],
    [-(gap + w / 2), 0],
    [0, 2 * gap],
    [0, -2 * gap],
  ];
  for (const [dx, dy] of tries) {
    const x = px + dx;
    const y = py + dy;
    const hit = boxes.some((b) => x - w / 2 < b.x1 && x + w / 2 > b.x0 && y - h / 2 < b.y1 && y + h / 2 > b.y0);
    if (!hit) return { x, y };
  }
  return { x: px, y: py + gap };
}
