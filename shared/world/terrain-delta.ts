/**
 * T-36 WE10a — player earthworks as sparse height deltas over the authored v2 terrain (pure; NOT wired into the game).
 * Design: docs/world/WE10-EARTHWORKS-FEASIBILITY.md.
 *
 *  - A delta is a set of 16 m tiles, each a 17 x 17 grid of whole-centimetre offsets on 1 m posts (Int16, little
 *    endian, base64). Neighbouring tiles share their border posts; writers keep both copies equal.
 *  - `withTerrainDelta(heightAt, delta)` wraps a game's heightAt; with no delta (or no tiles) it returns the very
 *    same function, so a world without earthworks is exactly its base. The memoised base context is never touched.
 *  - `bakeProject` levels one rectangular footprint to a plane (grade along, crossfall across) with a smooth blend
 *    band around it, on top of the current (base + delta) ground, and returns a NEW delta (rev + 1) plus the earth
 *    moved. Tiles that end up all zero are dropped. Ground farther than blend + 1.5 m (one post diagonal, the bilinear
 *    reach) from the footprint is exactly unchanged.
 *  - `footprintProtection` tests the WHOLE footprint polygon (+ blend) against protected geometry (roads and rivers
 *    as polylines, anchors as circles, the waterline and the play wall), not a sample mask.
 */
import type { World2Model } from './model.ts';
import { WORLD2_PLAY_HALF } from './model.ts';

export const DELTA_TILE = 16;
export const DELTA_POSTS = DELTA_TILE + 1;
const N = DELTA_POSTS * DELTA_POSTS;

export interface TerrainDelta {
  v: 1;
  /** World version the deltas belong to (only v2 worlds get earthworks). */
  base: 2;
  /** Increments on every committed project; previews carry the rev they were made on. */
  rev: number;
  /** "tx,tz" -> base64 Int16 LE grid (DELTA_POSTS^2), centimetres; index = j * DELTA_POSTS + i (j along z). */
  tiles: Record<string, string>;
}

export const emptyDelta = (): TerrainDelta => ({ v: 1, base: 2, rev: 0, tiles: {} });

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function encodeTile(cm: Int16Array): string {
  if (cm.length !== N) throw new Error('tile size');
  const bytes = new Uint8Array(N * 2);
  const dv = new DataView(bytes.buffer);
  for (let k = 0; k < N; k++) dv.setInt16(k * 2, cm[k]!, true);
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    s += B64[a >> 2]! + B64[((a & 3) << 4) | (b >> 4)]!;
    s += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)]! : '=';
    s += i + 2 < bytes.length ? B64[c & 63]! : '=';
  }
  return s;
}

/** null for anything that is not a well-formed tile (bad length or characters). */
export function decodeTile(s: unknown): Int16Array | null {
  if (typeof s !== 'string' || s.length !== Math.ceil((N * 2) / 3) * 4) return null;
  const bytes = new Uint8Array(N * 2);
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    const q = [0, 1, 2, 3].map((k) => (s[i + k] === '=' ? 0 : B64.indexOf(s[i + k]!)));
    if (q.some((v) => v < 0)) return null;
    const trip = (q[0]! << 18) | (q[1]! << 12) | (q[2]! << 6) | q[3]!;
    for (const sh of [16, 8, 0]) if (o < bytes.length) bytes[o++] = (trip >> sh) & 255;
  }
  const dv = new DataView(bytes.buffer);
  const out = new Int16Array(N);
  for (let k = 0; k < N; k++) out[k] = dv.getInt16(k * 2, true);
  return out;
}

const decoded = new WeakMap<Record<string, string>, Map<string, Int16Array | null>>();
function tileOf(d: TerrainDelta, key: string): Int16Array | null {
  let m = decoded.get(d.tiles);
  if (!m) decoded.set(d.tiles, (m = new Map()));
  let t = m.get(key);
  if (t === undefined) {
    t = d.tiles[key] === undefined ? null : decodeTile(d.tiles[key]);
    m.set(key, t);
  }
  return t;
}

/** Height offset (metres) of the delta at (x, z): bilinear between the centimetre posts; 0 outside every tile. */
export function deltaAt(d: TerrainDelta, x: number, z: number): number {
  const tx = Math.floor(x / DELTA_TILE);
  const tz = Math.floor(z / DELTA_TILE);
  const t = tileOf(d, `${tx},${tz}`);
  if (!t) return 0;
  const u = x - tx * DELTA_TILE;
  const v = z - tz * DELTA_TILE;
  const i = Math.min(DELTA_TILE - 1, Math.floor(u));
  const j = Math.min(DELTA_TILE - 1, Math.floor(v));
  const fu = u - i;
  const fv = v - j;
  const a = t[j * DELTA_POSTS + i]!;
  const b = t[j * DELTA_POSTS + i + 1]!;
  const c = t[(j + 1) * DELTA_POSTS + i]!;
  const e = t[(j + 1) * DELTA_POSTS + i + 1]!;
  return ((a + (b - a) * fu) * (1 - fv) + (c + (e - c) * fu) * fv) / 100;
}

/** The game's heightAt with the earthworks applied; the same function when there is nothing to apply. */
export function withTerrainDelta(heightAt: (x: number, z: number) => number, d: TerrainDelta | null | undefined): (x: number, z: number) => number {
  if (!d || Object.keys(d.tiles).length === 0) return heightAt;
  return (x, z) => heightAt(x, z) + deltaAt(d, x, z);
}

/** A rectangular project: starts at (x, z), runs `length` along yaw, `width` across (centred), level to a plane. */
export interface Footprint {
  x: number;
  z: number;
  yaw: number;
  length: number;
  width: number;
  /** Plane: startY + grade * s (along) + crossfall * t (across). */
  startY: number;
  grade: number;
  crossfall: number;
}

/** Footprint frame: along / across coordinates of a world point. */
function local(p: Footprint, x: number, z: number): [number, number] {
  const dx = x - p.x;
  const dz = z - p.z;
  return [dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw), dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)];
}

export interface BakeResult {
  delta: TerrainDelta;
  /** m^3 of ground removed / added (posts x 1 m^2). */
  cut: number;
  fill: number;
  /** Tiles written (sorted keys). */
  tiles: string[];
}

/**
 * Level the footprint on top of the current ground (base + `d`), blending back to the current ground over `blend`
 * metres outside it. Pure: returns a new delta; `d` is not changed.
 */
export function bakeProject(baseHeightAt: (x: number, z: number) => number, d: TerrainDelta, p: Footprint, blend = 2): BakeResult {
  const hl = p.width / 2;
  const cs = [
    [0, -hl - blend],
    [0, hl + blend],
    [p.length, -hl - blend],
    [p.length, hl + blend],
  ].map(([s, t]) => [p.x + Math.sin(p.yaw) * (s! + Math.sign(s! - p.length / 2) * blend) + Math.cos(p.yaw) * t!, p.z + Math.cos(p.yaw) * (s! + Math.sign(s! - p.length / 2) * blend) - Math.sin(p.yaw) * t!]);
  const x0 = Math.floor(Math.min(...cs.map((c) => c[0]!)));
  const x1 = Math.ceil(Math.max(...cs.map((c) => c[0]!)));
  const z0 = Math.floor(Math.min(...cs.map((c) => c[1]!)));
  const z1 = Math.ceil(Math.max(...cs.map((c) => c[1]!)));
  const work = new Map<string, Int16Array>();
  const grid = (key: string): Int16Array => {
    let t = work.get(key);
    if (!t) {
      const cur = tileOf(d, key);
      work.set(key, (t = cur ? cur.slice() : new Int16Array(N)));
    }
    return t;
  };
  let cut = 0;
  let fill = 0;
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) {
      const [s, t] = local(p, x, z);
      const ds = Math.max(0, -s, s - p.length);
      const dt = Math.max(0, Math.abs(t) - hl);
      const e = Math.hypot(ds, dt);
      if (e >= blend) continue;
      const k = e <= 0 ? 1 : 1 - (e / blend) * (e / blend) * (3 - (2 * e) / blend);
      const base = baseHeightAt(x, z);
      const cur = base + deltaAt(d, x, z);
      const target = p.startY + p.grade * Math.min(p.length, Math.max(0, s)) + p.crossfall * Math.min(hl, Math.max(-hl, t));
      const next = cur + (target - cur) * k;
      const cm = Math.max(-32767, Math.min(32767, Math.round((next - base) * 100)));
      const moved = cm / 100 + base - cur;
      if (moved > 0) fill += moved;
      else cut -= moved;
      // every tile that holds this post (1, 2 or 4 when it lies on tile borders)
      const txs = [Math.floor(x / DELTA_TILE)];
      if (x % DELTA_TILE === 0) txs.push(x / DELTA_TILE - 1);
      const tzs = [Math.floor(z / DELTA_TILE)];
      if (z % DELTA_TILE === 0) tzs.push(z / DELTA_TILE - 1);
      for (const tx of txs)
        for (const tz of tzs) {
          const i = x - tx * DELTA_TILE;
          const j = z - tz * DELTA_TILE;
          grid(`${tx},${tz}`)[j * DELTA_POSTS + i] = cm;
        }
    }
  const tiles: Record<string, string> = { ...d.tiles };
  for (const [key, t] of work) {
    if (t.every((v) => v === 0)) delete tiles[key];
    else tiles[key] = encodeTile(t);
  }
  return { delta: { v: 1, base: 2, rev: d.rev + 1, tiles }, cut: Math.round(cut * 1000) / 1000, fill: Math.round(fill * 1000) / 1000, tiles: [...work.keys()].sort() };
}

/**
 * W16: return ground to the authored level where `zero(x, z)` says so (whole 1 m posts), with a smooth ramp over `blend`
 * metres around it so no cliff is left where the kept earthworks meet the restored ground. Used by "restore ground here",
 * "restore the whole world" and the on-load clean-up of tiles under newly protected places. Pure; returns a NEW delta
 * (rev + 1) and the tiles it rewrote, or null when no post with an offset was chosen. Never adds ground: every offset
 * only shrinks toward 0 (|new| <= |old|), so a restore can never raise, dig or mint anything.
 */
export function relaxDelta(d: TerrainDelta, zero: (x: number, z: number) => boolean, blend = 2): { delta: TerrainDelta; tiles: string[] } | null {
  const posts = new Map<string, number>();
  const hit = new Set<string>();
  for (const key of Object.keys(d.tiles)) {
    const t = tileOf(d, key);
    if (!t) continue;
    const [tx, tz] = key.split(',').map(Number) as [number, number];
    for (let j = 0; j < DELTA_POSTS; j++)
      for (let i = 0; i < DELTA_POSTS; i++) {
        const cm = t[j * DELTA_POSTS + i]!;
        if (!cm) continue;
        const x = tx * DELTA_TILE + i;
        const z = tz * DELTA_TILE + j;
        const pk = `${x},${z}`;
        if (posts.has(pk)) continue;
        posts.set(pk, cm);
        if (zero(x, z)) hit.add(pk);
      }
  }
  if (!hit.size) return null;
  const R = Math.ceil(blend);
  const next = new Map<string, number>();
  for (const [pk, cm] of posts) {
    if (hit.has(pk)) {
      next.set(pk, 0);
      continue;
    }
    const [x, z] = pk.split(',').map(Number) as [number, number];
    let best = Infinity;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (hit.has(`${x + dx},${z + dz}`)) best = Math.min(best, Math.hypot(dx, dz));
    if (best >= blend) continue;
    const u = best / blend;
    next.set(pk, Math.trunc(cm * u * u * (3 - 2 * u)));
  }
  const work = new Map<string, Int16Array>();
  for (const [pk, cm] of next) {
    const [x, z] = pk.split(',').map(Number) as [number, number];
    const txs = [Math.floor(x / DELTA_TILE)];
    if (x % DELTA_TILE === 0) txs.push(x / DELTA_TILE - 1);
    const tzs = [Math.floor(z / DELTA_TILE)];
    if (z % DELTA_TILE === 0) tzs.push(z / DELTA_TILE - 1);
    for (const tx of txs)
      for (const tz of tzs) {
        const key = `${tx},${tz}`;
        let t = work.get(key);
        if (!t) {
          const src = tileOf(d, key);
          if (!src) continue; // that neighbour holds no offsets here
          t = new Int16Array(src);
          work.set(key, t);
        }
        t[(z - tz * DELTA_TILE) * DELTA_POSTS + (x - tx * DELTA_TILE)] = cm;
      }
  }
  const tiles: Record<string, string> = { ...d.tiles };
  for (const [key, t] of work) {
    if (t.every((v) => v === 0)) delete tiles[key];
    else tiles[key] = encodeTile(t);
  }
  return { delta: { v: 1, base: 2, rev: d.rev + 1, tiles }, tiles: [...work.keys()].sort() };
}

export interface ProtectWorld {
  model: World2Model;
  heightAt: (x: number, z: number) => number;
  waterLevel: number;
  lake: { x: number; z: number };
  lakeRadius: number;
  camp: { x: number; z: number };
  /** W16: authored places that are not in the model: quest sites, region finds and props (the hook fills it). */
  places?: readonly ProtectCircle[];
}
/** Dynamic things the caller adds: builds, players (online and offline), resource nodes, quest sites. */
export interface ProtectCircle {
  x: number;
  z: number;
  r: number;
  why: string;
}

/** Distance from a point (in the footprint frame) to the box [s0, s1] x [t0, t1]. */
function boxDist(s: number, t: number, s0: number, s1: number, t0: number, t1: number): number {
  return Math.hypot(Math.max(0, s0 - s, s - s1), Math.max(0, t0 - t, t - t1));
}
function segDist(ax: number, az: number, bx: number, bz: number, px: number, pz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const L = vx * vx + vz * vz;
  const k = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L)) : 0;
  return Math.hypot(ax + vx * k - px, az + vz * k - pz);
}
/** Distance between a segment and the box (both in the footprint frame); 0 when they touch or cross. */
function segBoxDist(a: [number, number], b: [number, number], s0: number, s1: number, t0: number, t1: number): number {
  // crossing test: clip the segment against the box (Liang–Barsky)
  let lo = 0;
  let hi = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  const lim: [number, number, number][] = [
    [-d[0]!, a[0] - s0, 0],
    [d[0]!, s1 - a[0], 0],
    [-d[1]!, a[1] - t0, 0],
    [d[1]!, t1 - a[1], 0],
  ];
  let inside = true;
  for (const [pp, q] of lim) {
    if (pp === 0) {
      if (q < 0) inside = false;
    } else {
      const r = q / pp;
      if (pp < 0) lo = Math.max(lo, r);
      else hi = Math.min(hi, r);
    }
  }
  if (inside && lo <= hi) return 0;
  const corners: [number, number][] = [
    [s0, t0],
    [s0, t1],
    [s1, t0],
    [s1, t1],
  ];
  return Math.min(
    boxDist(a[0], a[1], s0, s1, t0, t1),
    boxDist(b[0], b[1], s0, s1, t0, t1),
    ...corners.map(([cs, ct]) => segDist(a[0], a[1], b[0], b[1], cs, ct)),
  );
}

/**
 * Why the footprint (with its blend band) may not be built, or null. Roads and rivers are tested as polylines against
 * the whole rectangle, anchors and `extra` as circles, the waterline on the 1 m posts the delta would write.
 */
export function footprintProtection(p: Footprint, w: ProtectWorld, blend = 2, extra: readonly ProtectCircle[] = [], water = true): string | null {
  const hl = p.width / 2;
  const s0 = -blend;
  const s1 = p.length + blend;
  const t0 = -hl - blend;
  const t1 = hl + blend;
  const toW = (s: number, t: number): [number, number] => [p.x + Math.sin(p.yaw) * s + Math.cos(p.yaw) * t, p.z + Math.cos(p.yaw) * s - Math.sin(p.yaw) * t];
  for (const [s, t] of [
    [s0, t0],
    [s0, t1],
    [s1, t0],
    [s1, t1],
  ] as const) {
    const [x, z] = toW(s, t);
    if (Math.abs(x) > WORLD2_PLAY_HALF || Math.abs(z) > WORLD2_PLAY_HALF) return 'outside';
  }
  const circle = (x: number, z: number, r: number) => {
    const [s, t] = local(p, x, z);
    return boxDist(s, t, s0, s1, t0, t1) < r;
  };
  const line = (pts: readonly { x: number; z: number }[], margin: (i: number) => number) => {
    for (let i = 1; i < pts.length; i++) {
      const a = local(p, pts[i - 1]!.x, pts[i - 1]!.z);
      const b = local(p, pts[i]!.x, pts[i]!.z);
      if (segBoxDist(a, b, s0, s1, t0, t1) < margin(i)) return true;
    }
    return false;
  };
  const m = w.model;
  for (const r of m.roads) if (line(r.pts, (i) => r.halfWidth + Math.max(r.pts[i - 1]!.band, r.pts[i]!.band) + 2)) return 'road';
  for (const r of m.rivers) if (line(r.pts, () => r.width / 2 + 4)) return 'river';
  if (circle(w.lake.x, w.lake.z, w.lakeRadius + 12)) return 'lake';
  if (circle(w.camp.x, w.camp.z, 25)) return 'camp';
  for (const v of m.villages) if (circle(v.x, v.z, v.radius + 10)) return 'village';
  for (const v of m.dungeons) if (circle(v.x, v.z, 30)) return 'dungeon';
  for (const b of m.bridges) if (circle(b.x, b.z, b.length / 2 + 6)) return 'bridge';
  for (const v of m.poi) if (circle(v.x, v.z, v.radius + 5)) return 'poi';
  for (const v of m.lanterns) if (circle(v.x, v.z, 8)) return 'lantern';
  for (const v of m.bossArenas) if (circle(v.x, v.z, v.radius + 5)) return 'arena';
  for (const c of w.places ?? []) if (circle(c.x, c.z, c.r)) return c.why;
  for (const c of extra) if (circle(c.x, c.z, c.r)) return c.why;
  if (!water) return null;
  // waterline on the posts the delta would write (the stored resolution)
  for (let s = Math.ceil(s0); s <= s1; s++)
    for (let t = Math.ceil(t0); t <= t1; t++) {
      const [x, z] = toW(s, t);
      if (w.heightAt(x, z) < w.waterLevel + 0.6) return 'waterline';
    }
  return null;
}

/**
 * Max tiles a world may hold. Owner 2026-12-07 (batch 1 Q8): 1024 (about 100 large projects), with a save-size check
 * (DELTA_MAX_BYTES). A longer list is refused, not cut.
 */
export const DELTA_MAX_TILES = 1024;
/** Save-size check (Q8): the stored tile text of one world stays under 900 KB (1024 full tiles are ~800 KB). */
export const DELTA_MAX_BYTES = 900_000;

/** Bytes the delta's tiles take in a save (keys + base64 text; ASCII, so length = bytes). */
export function deltaBytes(d: TerrainDelta): number {
  let n = 0;
  for (const k in d.tiles) n += k.length + d.tiles[k]!.length + 6;
  return n;
}

/** Largest |offset| in metres over the given tiles (all tiles when `keys` is empty); 0 for none. */
export function deltaMaxAbs(d: TerrainDelta, keys: readonly string[] = []): number {
  let m = 0;
  for (const k of keys.length ? keys : Object.keys(d.tiles)) {
    const t = d.tiles[k] ? decodeTile(d.tiles[k]) : null;
    if (t) for (let i = 0; i < t.length; i++) m = Math.max(m, Math.abs(t[i]!));
  }
  return m / 100;
}

/**
 * WE10b: a delta from a save or a network frame (untrusted) as a clean TerrainDelta, or null. Keeps only well-formed
 * "tx,tz" keys inside the play square whose tile decodes; refuses wrong versions, a bad rev and oversize deltas.
 * Never throws, so a damaged save still loads (with its base ground).
 */
export function sanitizeDelta(raw: unknown): TerrainDelta | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { v?: unknown; base?: unknown; rev?: unknown; tiles?: unknown };
  if (r.v !== 1 || r.base !== 2 || typeof r.rev !== 'number' || !Number.isInteger(r.rev) || r.rev < 0) return null;
  if (!r.tiles || typeof r.tiles !== 'object' || Array.isArray(r.tiles)) return null;
  const entries = Object.entries(r.tiles as Record<string, unknown>);
  if (entries.length > DELTA_MAX_TILES) return null;
  let bytes = 0;
  for (const [k, s] of entries) bytes += k.length + (typeof s === 'string' ? s.length : 0) + 6;
  if (bytes > DELTA_MAX_BYTES) return null;
  const lim = Math.ceil(WORLD2_PLAY_HALF / DELTA_TILE);
  const tiles: Record<string, string> = {};
  for (const [k, s] of entries) {
    const m = /^(-?\d{1,3}),(-?\d{1,3})$/.exec(k);
    if (!m || Math.abs(Number(m[1])) > lim || Math.abs(Number(m[2])) > lim) continue;
    if (typeof s !== 'string' || !decodeTile(s)) continue;
    tiles[`${Number(m[1])},${Number(m[2])}`] = s;
  }
  return { v: 1, base: 2, rev: r.rev, tiles };
}
