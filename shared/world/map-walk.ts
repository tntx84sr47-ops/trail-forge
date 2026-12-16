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
/** W70: true when a w×h label centred at (x, y) overlaps any box. */
export function labelHits(x: number, y: number, w: number, h: number, boxes: readonly MapBox[]): boolean {
  return boxes.some((b) => x - w / 2 < b.x1 && x + w / 2 > b.x0 && y - h / 2 < b.y1 && y + h / 2 > b.y0);
}

/**
 * W70 (S-8aabb38): the short form of a place name for a crowded kid map — its last word («Flooded Shrine» → «Shrine»,
 * «Затопленное святилище» → «святилище», capitalised); one-word names stay as they are.
 */
export function shortName(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return name;
  const w = words[words.length - 1]!;
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** W72 (S-1ef1cc7): a village's short name on a crowded kid map — «Forest village» → «Forest» (RU names are one word). */
export function shortVillage(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length < 2 || !/^(village|деревня|село)$/i.test(words[words.length - 1]!)) return name;
  return words.slice(0, -1).join(' ');
}

/**
 * W65 (S-895ddee): a label that prefers its own spot — kept where it is when it hits nothing, else placeLabel's tries.
 * W68 (S-c05744c): in a crowded corner (all tries hit) it also tries the four diagonals and three steps up / down, and
 * as a last resort takes the spot that covers the least of the other labels (never blindly the first fallback).
 */
export function placeLabelAt(px: number, py: number, w: number, h: number, boxes: readonly MapBox[], gap = 16): { x: number; y: number } {
  const cover = (x: number, y: number): number => {
    let a = 0;
    for (const b of boxes) {
      const ox = Math.min(x + w / 2, b.x1) - Math.max(x - w / 2, b.x0);
      const oy = Math.min(y + h / 2, b.y1) - Math.max(y - h / 2, b.y0);
      if (ox > 0 && oy > 0) a += ox * oy;
    }
    return a;
  };
  const side = gap + w / 2;
  const tries: [number, number][] = [
    [0, 0],
    [0, gap],
    [0, -gap],
    [side, 0],
    [-side, 0],
    [0, 2 * gap],
    [0, -2 * gap],
    [side, -gap],
    [-side, -gap],
    [side, gap],
    [-side, gap],
    [0, -3 * gap],
    [0, 3 * gap],
  ];
  let best = { x: px, y: py, a: Infinity };
  for (const [dx, dy] of tries) {
    const a = cover(px + dx, py + dy);
    if (a === 0) return { x: px + dx, y: py + dy };
    if (a < best.a) best = { x: px + dx, y: py + dy, a };
  }
  return { x: best.x, y: best.y };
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
  // W130: when every try touches a box (a crowded map round the camp), take the one that covers the least, not the
  // first: the first (just below) sat right on the «Camp» name
  let best = { x: px, y: py + gap, a: Infinity };
  for (const [dx, dy] of tries) {
    const x = px + dx;
    const y = py + dy;
    let a = 0;
    for (const b of boxes) a += Math.max(0, Math.min(x + w / 2, b.x1) - Math.max(x - w / 2, b.x0)) * Math.max(0, Math.min(y + h / 2, b.y1) - Math.max(y - h / 2, b.y0));
    if (a === 0) return { x, y };
    if (a < best.a) best = { x, y, a };
  }
  return { x: best.x, y: best.y };
}
