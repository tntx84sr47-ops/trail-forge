/**
 * GFX-QUARRY — pure placement (no three.js) for the stone work in the v2 Moontrail hills. The villages build their
 * walls, hearths and foundations of stone, and they cut it near home: where a slope rises steeply above a gentler
 * foot a short walk out of a village, a quarry is worked into the hill — a stepped face of fresh-cut rock (two
 * benches) with its trodden floor of stone dust in front, a spoil heap of rubble off to one side, squared blocks
 * stacked ready, a sledge with a block on it for hauling, and shear legs (three poles lashed at the top) with a
 * block hanging from the rope. Q1: the quarries, one per village where the ground allows (two for the Ridge
 * village, which lives on stone). Q2: beside each face a lime kiln — a squat tower of rubble stone with its arched
 * draw-hole, firing (smoke, a glow at night) or cold, a heap of burnt white lime and brushwood for the fire. Deterministic per world (seed, village id); decorative only: no collision,
 * nothing saved.
 *
 * Frame of a quarry (partAt from woodcraft-model): the origin is the foot of the face, +z points up the slope into the
 * hill (the face looks down the slope, toward −z), x runs along the face.
 */
import type { TreeIndex } from './windthrow-model.ts';
import { partAt, type WoodEnv } from './woodcraft-model.ts';
import { fieldPoint, insideField, type Field } from './fields-model.ts';

export const QUARRY = {
  /** Distance from the village's edge (m). */
  dMin: 30,
  dMax: 230,
  tries: 160,
  salt: 4409,
  /** Quarries per village; a village in the 'ridge' region gets `ridge`. */
  perVillage: 1,
  ridge: 2,
  /** The face: its width along x, the slope of the hill above its foot (degrees, measured over `faceProbe` m). */
  width: 14,
  faceProbe: 7,
  slopeMin: 17,
  slopeMax: 38,
  /** The floor in front (toward −z): at most this steep. */
  floorD: 7,
  floorSlope: 15,
  /** The face's height above its foot (m), by tint. */
  faceH: [3.4, 6] as const,
  /** The lower bench: its height as a share of the face, its depth (m). */
  bench: 0.5,
  benchD: 1.7,
  /** The rock reaches this far into the hill (m) before it dives under the ground. */
  depth: 13,
  campClear: 110,
  /** Below the lowest the ridge's snow line ever reaches (GFX-SNOWLINE LINE_FRESH 132 m, less its ragged edge): nobody
   * cuts stone in a snowfield. */
  maxY: 105,
  /** No standing tree on the floor and the face (within this radius of partAt(0, 1)). */
  clearR: 9,
  /** Kept this far from other quarries. */
  gap: 60,
  /** The parts on the floor (x, z in the frame). */
  spoil: { x: 8.6, z: -5.5 },
  blocks: { x: -4.2, z: -3.6 },
  sledge: { x: -1.2, z: -6.2 },
  legs: { x: 2.6, z: -2.4 },
  /** Q2: the lime kiln beside the face (its draw-hole looking down the floor, −z), its heap of burnt lime and its
   * brushwood; `burning` of them are firing now (smoke by day, a glow at the draw-hole and the pot at night). */
  kiln: { x: -11.8, z: -1.2 },
  lime: { x: -9.2, z: -4.6 },
  brush: { x: -14.6, z: -4.4 },
  burning: 0.7,
  /** Drawn within this many metres of the camera, per graphics quality (0 = off): a quarry face is big. */
  reach: { low: 0, medium: 170, high: 240, ultra: 300 } as Readonly<Record<string, number>>,
} as const;

export const quarryOn = (search: string): boolean => new URLSearchParams(search).get('quarry') !== '0';

export interface Quarry {
  village: string;
  x: number;
  z: number;
  yaw: number;
  /** the face's height above its foot (m) */
  faceH: number;
  /** 0..1: variation (stone tint, the stack, the spoil) */
  tint: number;
  /** Q2: its lime kiln is firing */
  burning: boolean;
}

function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

const deg = (rise: number, run: number): number => (Math.atan(rise / run) * 180) / Math.PI;

/** The floor parts that must be on good ground (and not too steep). */
export const FLOOR_PARTS: readonly (readonly [number, number])[] = [
  [0, -2], [-QUARRY.width * 0.35, -2], [QUARRY.width * 0.35, -2], [0, -QUARRY.floorD],
  [QUARRY.spoil.x, QUARRY.spoil.z], [QUARRY.blocks.x, QUARRY.blocks.z], [QUARRY.sledge.x, QUARRY.sledge.z], [QUARRY.legs.x, QUARRY.legs.z],
  [QUARRY.kiln.x, QUARRY.kiln.z], [QUARRY.lime.x, QUARRY.lime.z], [QUARRY.brush.x, QUARRY.brush.z],
];

/**
 * Is the spot (the face's foot at x, z, looking down the slope) good for a quarry? The hill rises steeply above it
 * along the whole width of the face, the floor in front is gentler and on good ground, clear of the camp, the keep
 * circles and the villages. Returns the yaw (+z up the slope) or null.
 */
export function quarryYaw(env: WoodEnv, x: number, z: number): number | null {
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < QUARRY.campClear) return null;
  if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + QUARRY.width)) return null;
  if (env.villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + QUARRY.dMin - 5)) return null;
  const gx = env.height(x + 3, z) - env.height(x - 3, z), gz = env.height(x, z + 3) - env.height(x, z - 3);
  if (Math.hypot(gx, gz) < 1e-3) return null;
  const yaw = Math.atan2(gx, gz);
  const q = { x, z, yaw };
  const y0 = env.height(x, z);
  if (y0 > QUARRY.maxY) return null;
  for (const lx of [-QUARRY.width / 2, 0, QUARRY.width / 2]) {
    const a = partAt(q, lx, 0), b = partAt(q, lx, QUARRY.faceProbe);
    const s = deg(env.height(b.x, b.z) - env.height(a.x, a.z), QUARRY.faceProbe);
    if (s < QUARRY.slopeMin || s > QUARRY.slopeMax) return null;
    // the foot runs level along the face (within 1.6 m)
    if (Math.abs(env.height(a.x, a.z) - y0) > 1.6) return null;
    if (!env.ok(a.x, a.z) || !env.ok(b.x, b.z)) return null;
  }
  for (const [lx, lz] of FLOOR_PARTS) {
    const p = partAt(q, lx, lz);
    if (!env.ok(p.x, p.z)) return null;
    if (y0 - env.height(p.x, p.z) > Math.tan((QUARRY.floorSlope * Math.PI) / 180) * Math.hypot(lx * 0.3, lz) + 0.6) return null;
  }
  return yaw;
}

/**
 * The quarries of every village. `trees` (optional): the real standing trees (none on the floor or the face);
 * `avoid`: circles to keep clear of (the woodcraft sites, the fire scars).
 */
export function quarries(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Quarry[] {
  const out: Quarry[] = [];
  for (const v of env.villages) {
    const vh = strHash(v.id) ^ QUARRY.salt;
    const want = env.region(v.x, v.z) === 'ridge' ? QUARRY.ridge : QUARRY.perVillage;
    for (let n = 0, got = 0; n < QUARRY.tries && got < want; n++) {
      const H = (k: number) => hash01(seed, vh, n * 16 + k);
      const a = H(0) * Math.PI * 2, d = v.r + QUARRY.dMin + (QUARRY.dMax - QUARRY.dMin) * H(1);
      const x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < QUARRY.gap)) continue;
      if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 8) + QUARRY.width)) continue;
      const yaw = quarryYaw(env, x, z);
      if (yaw === null) continue;
      if (trees) {
        const c = partAt({ x, z, yaw }, 0, 1);
        if (trees.near(c.x, c.z, QUARRY.clearR).length) continue;
      }
      const tint = H(4);
      out.push({ village: v.id, x, z, yaw, faceH: QUARRY.faceH[0] + (QUARRY.faceH[1] - QUARRY.faceH[0]) * tint, tint, burning: H(5) < QUARRY.burning });
      got++;
    }
  }
  return out;
}

/** The face is quarried out in blocks this wide along x: each block stands a little forward or back, higher or lower. */
export const BLOCK_W = 1.75;

/** Which block of the face lx is in, and its offsets: forward / back of the face line (m), up / down (m). */
export function faceBlock(q: Quarry, lx: number, row: 0 | 1): { i: number; dz: number; dy: number } {
  const i = Math.floor((lx + QUARRY.width / 2) / BLOCK_W);
  const r = (k: number) => hash01(Math.round(q.tint * 1e6), i * 7 + row * 3, k);
  return { i, dz: (r(1) - 0.5) * 0.7, dy: (r(2) - 0.5) * 0.7 };
}

/**
 * The top of the cut rock at (lx, lz) of the frame, above the face's foot (m): the lower bench up to `benchD`, then
 * the full face, its top falling back and diving into the hill a few metres behind the edge. Stepped block by block,
 * the sides lower. NaN in front of the face.
 */
export function rockTop(q: Quarry, lx: number, lz: number): number {
  if (lz < 0) return NaN;
  const w = QUARRY.width / 2;
  const edge = Math.min(1, Math.max(0, (Math.abs(lx) - w * 0.5) / (w * 0.5)));
  const n = Math.sin(lx * 1.7 + q.tint * 9) * 0.08 + Math.sin(lx * 3.9 + lz * 1.3 + q.tint * 4) * 0.06;
  const B = QUARRY.benchD;
  if (lz < B) return q.faceH * QUARRY.bench * (1 - 0.6 * edge * edge) + faceBlock(q, lx, 0).dy * 0.6 + n;
  const back = lz - B;
  return q.faceH * (1 - 0.8 * edge * edge) + faceBlock(q, lx, 1).dy - 0.25 * back - 0.4 * Math.max(0, back - 2.5) ** 1.5 + n;
}

// ==== Q3: dry-stone walls round the Meadow fields ====

export const WALLS = {
  /** The wall runs this far outside the field's edge (m); the fields' gap is 4 m. */
  offset: 1.2,
  /** One wall piece (m) along the wall. */
  piece: 2,
  /** The gate's gap (m), one per field on the side toward the village. */
  gate: 3.2,
  /** Share of the field corners with a heap of stones picked off the field. */
  heaps: 0.35,
  salt: 6311,
  reach: { low: 0, medium: 150, high: 210, ultra: 260 } as Readonly<Record<string, number>>,
} as const;

export interface WallPiece { x: number; z: number; yaw: number; s: number }
export interface Walls { pieces: WallPiece[]; gates: { x: number; z: number; yaw: number }[]; heaps: { x: number; z: number; s: number }[] }

/**
 * The walls of the fields: each field's outer edges walled `offset` m out; between two neighbouring fields one wall
 * (the earlier field's); the side facing the village has a gate gap; pieces never on a road or water. Deterministic.
 */
export function fieldWalls(fields: readonly Field[], seed: number, village: { x: number; z: number } | null, blocked: (x: number, z: number) => boolean): Walls {
  const out: Walls = { pieces: [], gates: [], heaps: [] };
  fields.forEach((f, fi) => {
    const o = WALLS.offset;
    // the four edges: (u, v) of the edge's middle, its outward normal in (u, v), its length, its yaw along it
    const edges = [
      { u: f.len / 2 + o, v: 0, nu: 1, nv: 0, L: f.wid + 2 * o },
      { u: -f.len / 2 - o, v: 0, nu: -1, nv: 0, L: f.wid + 2 * o },
      { u: 0, v: f.wid / 2 + o, nu: 0, nv: 1, L: f.len + 2 * o },
      { u: 0, v: -f.wid / 2 - o, nu: 0, nv: -1, L: f.len + 2 * o },
    ];
    // the gate: on the long side facing the village
    let gateEdge = -1;
    if (village) {
      let best = -Infinity;
      edges.forEach((e, k) => {
        if (k < 2) return;
        const m = fieldPoint(f, e.u, e.v), c = fieldPoint(f, 0, 0);
        const dot = ((m.x - c.x) * (village.x - c.x) + (m.z - c.z) * (village.z - c.z)) / (Math.hypot(village.x - c.x, village.z - c.z) || 1);
        if (dot > best) { best = dot; gateEdge = k; }
      });
    }
    edges.forEach((e, k) => {
      const probe = fieldPoint(f, e.u + e.nu * 4, e.v + e.nv * 4);
      const other = fields.findIndex((g, gi) => gi !== fi && insideField(g, probe.x, probe.z, 0.5));
      if (other >= 0 && other < fi) return; // the neighbour walls this side
      // along the edge: t from −L/2 to L/2 in (u, v) = (e.u, e.v) + t·(−nv, nu)
      const du = -e.nv, dv = e.nu;
      const gateAt = k === gateEdge ? (hash01(seed, fi * 4 + k, WALLS.salt) - 0.5) * (e.L - WALLS.gate * 3) : NaN;
      const n = Math.ceil(e.L / WALLS.piece);
      for (let i = 0; i < n; i++) {
        const t0 = -e.L / 2 + i * WALLS.piece, t1 = Math.min(e.L / 2, t0 + WALLS.piece);
        const tm = (t0 + t1) / 2;
        if (Math.abs(tm - gateAt) < WALLS.gate / 2 + 0.5) continue;
        const p = fieldPoint(f, e.u + du * tm, e.v + dv * tm);
        if (blocked(p.x, p.z)) continue;
        const a = fieldPoint(f, e.u + du * t0, e.v + dv * t0), b = fieldPoint(f, e.u + du * t1, e.v + dv * t1);
        out.pieces.push({ x: p.x, z: p.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), s: (t1 - t0) / WALLS.piece });
      }
      if (k === gateEdge) {
        const g = fieldPoint(f, e.u + du * gateAt, e.v + dv * gateAt), a = fieldPoint(f, e.u + du * (gateAt - 1), e.v + dv * (gateAt - 1));
        if (!blocked(g.x, g.z)) out.gates.push({ x: g.x, z: g.z, yaw: Math.atan2(g.x - a.x, g.z - a.z) });
      }
    });
    // heaps of stones picked off the field, just inside its walls at some corners
    for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      if (hash01(seed, fi * 8 + su * 2 + sv, WALLS.salt + 1) > WALLS.heaps) continue;
      const p = fieldPoint(f, su * (f.len / 2 - 0.6), sv * (f.wid / 2 - 0.6));
      if (!blocked(p.x, p.z)) out.heaps.push({ x: p.x, z: p.z, s: 0.7 + 0.5 * hash01(seed, fi, su * 3 + sv + 50) });
    }
  });
  return out;
}

// ==== Q4: sheep folds ====
export const FOLD = {
  /** The fold's radius (m) to the wall's middle, and its gap toward the village. */
  r: 6.5,
  gap: 2.4,
  dMin: 25,
  dMax: 160,
  tries: 120,
  salt: 7717,
  /** open, flat ground: wood density at most this, no tree within r + 3, slope at most this (deg) round the ring */
  maxDensity: 0.5,
  maxSlope: 8,
  /** the stone trough inside, against the wall opposite the gap */
  trough: 4.6,
} as const;

export interface Fold { village: string; x: number; z: number; yaw: number }

/** Q4: one sheep fold per village on open, flat, good ground near it, its gap (+z of its frame) toward the village. */
export function folds(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Fold[] {
  const out: Fold[] = [];
  for (const v of env.villages) {
    const vh = strHash(v.id) ^ FOLD.salt;
    // a second pass (a hill or a forest village): any wood density, a little steeper
    for (let n = 0; n < FOLD.tries * 2; n++) {
      const strict = n < FOLD.tries;
      const H = (k: number) => hash01(seed, vh, n * 16 + k);
      const a = H(0) * Math.PI * 2, d = v.r + FOLD.dMin + (FOLD.dMax - FOLD.dMin) * H(1);
      const x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d;
      const yaw = Math.atan2(v.x - x, v.z - z);
      if (Math.hypot(x - env.camp.x, z - env.camp.z) < QUARRY.campClear) continue;
      if (strict && env.density(x, z) > FOLD.maxDensity) continue;
      if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + FOLD.r + 4)) continue;
      if (env.villages.some((w) => Math.hypot(w.x - x, w.z - z) < w.r + FOLD.dMin - 5)) continue;
      if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 8) + FOLD.r + 4)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 40)) continue;
      const y0 = env.height(x, z);
      let ok = env.ok(x, z);
      for (let i = 0; i < 12 && ok; i++) {
        const t = (i / 12) * Math.PI * 2, px = x + Math.sin(t) * FOLD.r, pz = z + Math.cos(t) * FOLD.r;
        if (!env.ok(px, pz) || Math.abs(env.height(px, pz) - y0) > Math.tan(((strict ? FOLD.maxSlope : FOLD.maxSlope * 1.5) * Math.PI) / 180) * FOLD.r) ok = false;
      }
      if (!ok) continue;
      if (trees && trees.near(x, z, FOLD.r + 3).length) continue;
      out.push({ village: v.id, x, z, yaw });
      break;
    }
  }
  return out;
}

/** Q4: the wall pieces of a fold: round its ring, the gap toward +z (its village) left open. */
export function foldPieces(f: Fold): WallPiece[] {
  const C = 2 * Math.PI * FOLD.r, n = Math.round(C / WALLS.piece), step = (2 * Math.PI) / n;
  const out: WallPiece[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * step; // angle from the frame's +z
    // the gap: centred on +z
    const arc = Math.min(t, 2 * Math.PI - t) * FOLD.r;
    if (arc < FOLD.gap / 2 + WALLS.piece * 0.4) continue;
    const p = partAt(f, Math.sin(t) * FOLD.r, Math.cos(t) * FOLD.r);
    const a = partAt(f, Math.sin(t - 0.1) * FOLD.r, Math.cos(t - 0.1) * FOLD.r), b = partAt(f, Math.sin(t + 0.1) * FOLD.r, Math.cos(t + 0.1) * FOLD.r);
    out.push({ x: p.x, z: p.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), s: (step * FOLD.r) / WALLS.piece * 1.02 });
  }
  return out;
}

/** Q4: half the fold's real gateway (m along the ring): from its middle to the end of the first piece of wall. */
export function foldGapHalf(): number {
  const C = 2 * Math.PI * FOLD.r, n = Math.round(C / WALLS.piece), step = (2 * Math.PI) / n;
  let kept = Infinity;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * step, arc = Math.min(t, 2 * Math.PI - t) * FOLD.r;
    if (arc >= FOLD.gap / 2 + WALLS.piece * 0.4) kept = Math.min(kept, arc);
  }
  return kept - (step * FOLD.r) / 2;
}
