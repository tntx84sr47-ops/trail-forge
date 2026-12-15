/**
 * GFX-HOMESTEADS — pure placement rules (no three.js) for the worked land just outside each village: kitchen gardens
 * and a washing line (H1), an orchard and a bee yard (H2). Real villages are ringed by this land: the gardens are close
 * to the houses (you carry water and kitchen scraps to them), the orchard and the hives a little further out.
 *
 * Each village gets its lots in one ring: outside the village's building ring (the sim builds at most
 * 5 + 0.55·radius from the centre, see villages/sim.ts findSite) and inside the band where no forest tree may grow
 * (okGround keeps trees radius + 10 away), so a garden never has a pine in the middle of it. A lot is a rectangle,
 * long side along the ring (tangential, local x), short side radial (local z, +z pointing away from the village, the
 * gate on −z toward the houses). Its whole footprint must be off roads, dry, gently sloped, outside other lanes'
 * keep circles (stables, pastures, piers, places, props, quest sites) and clear of the village buildings and of
 * every other lot. Deterministic per world (seed, village), decorative only: nothing saved, no collision.
 */

export type LotKind = 'garden' | 'washing' | 'orchard' | 'bees';

export interface LotDef {
  kind: LotKind;
  /** tangential length (m, local x) */
  w: number;
  /** radial depth (m, local z) */
  d: number;
  stage: 1 | 2;
}

/** Per village, in placement order (earlier lots keep their spots when later stages add more). */
export const LOTS: readonly LotDef[] = [
  { kind: 'garden', w: 8, d: 5.5, stage: 1 },
  { kind: 'washing', w: 7, d: 2.6, stage: 1 },
  { kind: 'garden', w: 6.5, d: 5, stage: 1 },
  // H2: further round the ring, an orchard (two rows of fruit trees) and a bee yard
  { kind: 'orchard', w: 15, d: 6.5, stage: 2 },
  { kind: 'bees', w: 4.6, d: 3, stage: 2 },
];

export const HOME = {
  /** Clear of the village's building ring by this much (m). */
  buildClear: 6,
  /** Inside the tree-free band (trees keep radius + 10 away), less this margin. */
  treeMargin: 0.5,
  /** Lots on the same village keep apart by this much besides their own size (m). */
  gap: 2.5,
  /** A village building's footprint (solid radius) plus this keeps clear of a lot (m). */
  buildingClear: 2.5,
  /** Highest minus lowest ground under a lot (m). */
  maxRise: 1.6,
  /** Angles tried round the ring. */
  dirs: 48,
} as const;

export const homesteadsOn = (search: string): boolean => new URLSearchParams(search).get('homesteads') !== '0';

export interface HomeVillage {
  id: string;
  x: number;
  z: number;
  /** the sim's village radius (VillageState.radius) */
  radius: number;
  buildings: readonly { x: number; z: number; r: number }[];
}

export interface HomeEnv {
  heightAt(x: number, z: number): number;
  road(x: number, z: number): boolean;
  water(x: number, z: number): boolean;
  villages: readonly HomeVillage[];
  /** circles the whole footprint keeps clear of */
  keep?: readonly { x: number; z: number; r: number }[];
  /** other ground kept clear (the Meadow crop fields, the mill) */
  blocked?(x: number, z: number): boolean;
  /** the road centre lines (H3 walls run beside them) */
  roads?: readonly WallRoad[];
}

export interface Lot {
  id: string;
  village: string;
  kind: LotKind;
  x: number;
  z: number;
  /** local +z points this way (away from the village) */
  yaw: number;
  w: number;
  d: number;
  stage: number;
}

/** The ring a village's lots stand in: [inner, outer] distance from the centre (m). */
export function lotRing(radius: number): [number, number] {
  return [5 + 0.55 * Math.max(6, radius) + HOME.buildClear, radius + 10 - HOME.treeMargin];
}

function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** Sample points of a lot rectangle (corners, edge midpoints, quarter points and the centre), in world space. */
export function lotPoints(x: number, z: number, yaw: number, w: number, d: number): [number, number][] {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const out: [number, number][] = [];
  for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) {
    for (const v of [-0.5, 0, 0.5]) {
      const lx = u * w, lz = v * d;
      out.push([x + lx * cy + lz * sy, z - lx * sy + lz * cy]);
    }
  }
  return out;
}

const circleOf = (l: { w: number; d: number }): number => Math.hypot(l.w, l.d) / 2;

function lotFree(env: HomeEnv, v: HomeVillage, def: LotDef, x: number, z: number, yaw: number, placed: readonly Lot[]): boolean {
  let lo = Infinity, hi = -Infinity;
  for (const [px, pz] of lotPoints(x, z, yaw, def.w, def.d)) {
    if (env.road(px, pz) || env.water(px, pz) || env.blocked?.(px, pz)) return false;
    for (const k of env.keep ?? []) if (Math.hypot(k.x - px, k.z - pz) < k.r) return false;
    for (const b of v.buildings) if (Math.hypot(b.x - px, b.z - pz) < b.r + HOME.buildingClear) return false;
    const y = env.heightAt(px, pz);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  if (hi - lo > HOME.maxRise) return false;
  const r = circleOf(def);
  for (const l of placed) if (Math.hypot(l.x - x, l.z - z) < r + circleOf(l) + HOME.gap) return false;
  // other villages' rings stay theirs (two villages never share a garden)
  for (const o of env.villages) if (o.id !== v.id && Math.hypot(o.x - x, o.z - z) < lotRing(o.radius)[1] + r) return false;
  return true;
}

/** The lots of one world. `seed` turns where round the ring each village starts looking. */
export function homesteadLots(env: HomeEnv, seed: number, defs: readonly LotDef[] = LOTS): Lot[] {
  const out: Lot[] = [];
  for (const v of env.villages) {
    const [rIn, rOut] = lotRing(v.radius);
    const a0 = hash01(`${seed}:${v.id}`) * Math.PI * 2;
    defs.forEach((def, i) => {
      // the band may be too narrow for a deep lot: then it sits as far in as it can
      const rMin = rIn + def.d / 2, rMax = Math.max(rMin, rOut - def.d / 2);
      let at: Lot | null = null;
      for (let k = 0; k < HOME.dirs && !at; k++) {
        // alternate either side of this lot's own start, so the lots of one village spread round it
        const a = a0 + i * 2.1 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * ((Math.PI * 2) / HOME.dirs);
        for (let r = rMin; r <= rMax + 1e-6 && !at; r += 1) {
          const x = v.x + Math.sin(a) * r, z = v.z + Math.cos(a) * r;
          if (lotFree(env, v, def, x, z, a, out)) at = { id: `${v.id}:${def.kind}:${i}`, village: v.id, kind: def.kind, x, z, yaw: a, w: def.w, d: def.d, stage: def.stage };
        }
      }
      if (at) out.push(at);
    });
  }
  return out;
}

/** Laundry is taken in when it rains (a real household does) and at night. */
/** Bees fly on dry, mild days only (they stay in the hive in rain, wind gusts and the dark). */
export function beesOut(weather: string, timeOfDay: number, wind: number): boolean {
  return weather !== 'rain' && weather !== 'storm' && timeOfDay > 0.3 && timeOfDay < 0.75 && wind < 0.85;
}

/**
 * Where bee `i` of a hive is at time t (local to the hive mouth): out to a flower patch and back on a loop of its own,
 * low over the ground (0.3–1.4 m), never more than `range` m away.
 */
export function beeAt(i: number, t: number, range: number): { x: number; y: number; z: number } {
  const k = i * 2.399; // golden-angle spread of the loops
  const sp = 0.35 + (i % 5) * 0.07;
  const a = t * sp + k;
  const r = range * 0.75 * (0.45 + 0.55 * Math.abs(Math.sin(t * sp * 0.5 + k))); // x and z loops together reach 1.22 r at most
  return {
    x: Math.cos(a + k) * r + Math.sin(t * 7.3 + k) * 0.08,
    y: 0.3 + 0.55 * (1 + Math.sin(t * 1.7 + k)) + Math.sin(t * 11 + k) * 0.05,
    z: Math.sin(a * 1.3 + k) * r * 0.7 + Math.cos(t * 6.1 + k) * 0.08,
  };
}

export function laundryOut(weather: string, timeOfDay: number): boolean {
  return weather !== 'rain' && weather !== 'storm' && timeOfDay > 0.27 && timeOfDay < 0.8;
}

/**
 * How far a hanging cloth swings (radians about its line), from the wind strength (0..1), gust (0..1), the angle between
 * the wind and the line's normal, and time: a steady lean plus flutter, more for light cloth.
 */
export function clothSwing(strength: number, gust: number, across: number, t: number, phase: number, light: number): number {
  const push = Math.cos(across); // wind straight through the sheet pushes it most
  const lean = (0.12 + 0.55 * strength + 0.35 * gust) * push * (0.7 + 0.3 * light);
  const flutter = (0.05 + 0.12 * strength + 0.18 * gust) * light * Math.sin(t * (2.4 + 1.3 * light) + phase) + 0.03 * Math.sin(t * 5.1 + phase * 2.3);
  return Math.max(-1.1, Math.min(1.1, lean + flutter));
}

// ---- H3: dry-stone walls and hedgerows along the roads leaving a village ----

export type WallKind = 'stone' | 'hedge';

export const WALLS = {
  /** Walls start at the lot ring's inner edge and run out this far beyond its outer edge (m). */
  beyond: 20,
  /** Outside the road's blend band by this much (m). */
  verge: 0.7,
  /** Sample step along the road (m). */
  step: 1,
  /** Shortest run kept (m). */
  minRun: 4,
  /** Clear of a lot rectangle by this much (m). */
  lotClear: 0.8,
  /** Neighbouring wall points further apart than this start a new run (m). */
  maxJump: 2.2,
} as const;

/** Stone where the country is stony (the Ridge, the lake shore), hedges on the farm land (Meadow, Forest). */
export const WALL_OF: Readonly<Record<string, WallKind>> = { ridge: 'stone', lakeside: 'stone', meadow: 'hedge', forest: 'hedge' };
/** Road surfaces that get no walls (boardwalks and bridges stand over water or marsh). */
const NO_WALL = new Set(['boardwalk', 'bridge', 'bridge_or_ferry']);

export interface WallRoad {
  id: string;
  surface: string;
  halfWidth: number;
  pts: readonly { x: number; z: number; band: number }[];
}

export interface WallRun {
  id: string;
  village: string;
  kind: WallKind;
  /** points along the wall, about WALLS.step apart */
  pts: { x: number; z: number }[];
}

/** Is (x, z) inside lot `l` grown by `m` metres? */
export function inLot(l: Lot, x: number, z: number, m: number): boolean {
  const dx = x - l.x, dz = z - l.z;
  const cy = Math.cos(l.yaw), sy = Math.sin(l.yaw);
  const lx = dx * cy - dz * sy, lz = dx * sy + dz * cy;
  return Math.abs(lx) <= l.w / 2 + m && Math.abs(lz) <= l.d / 2 + m;
}

/** The walls and hedges of one world: both verges of each road leaving a village, broken where the ground is not free. */
export function wallRuns(env: HomeEnv, roads: readonly WallRoad[], lots: readonly Lot[]): WallRun[] {
  const out: WallRun[] = [];
  for (const v of env.villages) {
    const kind = WALL_OF[v.id];
    if (!kind) continue;
    const [rIn, rOut] = lotRing(v.radius);
    const far = rOut + WALLS.beyond;
    for (const r of roads) {
      if (NO_WALL.has(r.surface)) continue;
      for (const side of [-1, 1] as const) {
        let run: { x: number; z: number }[] = [];
        let n = 0;
        const flush = (): void => {
          if (run.length * WALLS.step >= WALLS.minRun) out.push({ id: `${v.id}:${r.id}:${side}:${n++}`, village: v.id, kind, pts: run });
          run = [];
        };
        // walk the centre line in WALLS.step steps, keep the stretch inside [rIn, far] of this village
        for (let i = 0; i + 1 < r.pts.length; i++) {
          const a = r.pts[i]!, b = r.pts[i + 1]!;
          const L = Math.hypot(b.x - a.x, b.z - a.z);
          if (L < 1e-6) continue;
          const tx = (b.x - a.x) / L, tz = (b.z - a.z) / L;
          for (let s = 0; s < L; s += WALLS.step) {
            const cx = a.x + tx * s, cz = a.z + tz * s;
            const dv = Math.hypot(cx - v.x, cz - v.z);
            if (dv < rIn || dv > far) { flush(); continue; }
            const band = a.band + (b.band - a.band) * (s / L);
            const off = r.halfWidth + band + WALLS.verge;
            // left of the travel direction is (−tz, tx)
            const x = cx - tz * off * side, z = cz + tx * off * side;
            if (!wallFree(env, v, x, z, lots)) { flush(); continue; }
            // the blend band widens where the road cuts deeper: a jump in the verge line ends the run (a gap, not a zig-zag)
            const last = run[run.length - 1];
            if (last && Math.hypot(last.x - x, last.z - z) > WALLS.maxJump) flush();
            run.push({ x, z });
          }
        }
        flush();
      }
    }
  }
  return out;
}

function wallFree(env: HomeEnv, v: HomeVillage, x: number, z: number, lots: readonly Lot[]): boolean {
  if (env.road(x, z) || env.water(x, z) || env.blocked?.(x, z)) return false;
  for (const k of env.keep ?? []) if (Math.hypot(k.x - x, k.z - z) < k.r) return false;
  for (const b of v.buildings) if (Math.hypot(b.x - x, b.z - z) < b.r + HOME.buildingClear) return false;
  for (const l of lots) if (inLot(l, x, z, WALLS.lotClear)) return false;
  return true;
}
