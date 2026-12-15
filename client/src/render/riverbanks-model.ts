/**
 * GFX-RIVERBANKS — pure placement (no three.js) for what a real river has in and along it on v2 worlds:
 * R1 boulders breaking the surface (more where the river falls steeply: the Ridge run is a mountain stream, the lake
 * outflow a lowland river), each with a foam collar and a wake trailing downstream; gravel bars on the inside of bends
 * (where real rivers drop their gravel). Deterministic per world (river id, index along it). Decorative only: off
 * bridges, the swim pool, the diving stone, road crossings and every keep circle.
 */

export const BANKS = {
  /** Sample step along a river (m). */
  step: 4,
  /** Boulders per metre at a flat reach and per metre of fall per metre (gradient). */
  boulderBase: 0.012,
  boulderPerGrade: 0.9,
  boulderMax: 0.2,
  /** Boulder radius range (m). */
  rMin: 0.35,
  rMax: 0.8,
  /** A bend sharper than this (rad over ±BEND_SPAN samples) gets a gravel bar on its inside. */
  bendRad: 0.2,
  bendSpan: 4,
  /** Gravel bars at least this far apart along a river (m). */
  barGap: 28,
  /** Clear of a bridge by this much plus the river half width (m). */
  bridgeClear: 9,
  /** Clear of the lake (river mouths) by this much beyond the lake rim (m). */
  lakeClear: 6,
  /** Drawn within this many metres of the camera, per graphics quality. */
  reach: { low: 0, medium: 70, high: 110, ultra: 140 } as Readonly<Record<string, number>>,
} as const;

export const riverbanksOn = (search: string): boolean => new URLSearchParams(search).get('riverbanks') !== '0';

export interface BankRiver {
  id: string;
  width: number;
  pts: readonly { x: number; z: number; s: number; surface: number }[];
}

export interface BankEnv {
  rivers: readonly BankRiver[];
  bridges: readonly { x: number; z: number; river: string }[];
  /** circles kept clear (the swim pool, the diving stone, other lanes' things) */
  keep: readonly { x: number; z: number; r: number }[];
  road(x: number, z: number): boolean;
  /** is this point in the lake (rivers end in it: their mouths are the lake's shore, R3) */
  inLake?(x: number, z: number): boolean;
}

export interface Boulder {
  river: string;
  x: number;
  z: number;
  /** water surface there */
  surface: number;
  r: number;
  /** downstream direction (yaw: local +z points this way) */
  flow: number;
  /** foam strength 0..1 (steeper water foams more) */
  foam: number;
  rot: number;
}

export interface GravelBar {
  river: string;
  x: number;
  z: number;
  surface: number;
  /** along the river */
  flow: number;
  len: number;
  wide: number;
}

export function hash01(s: string, k: number): number {
  let h = 2166136261 ^ k;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Point, tangent (unit, downstream) and surface at distance s along a river. */
export function riverAtS(r: BankRiver, s: number): { x: number; z: number; tx: number; tz: number; surface: number } {
  const p = r.pts;
  let i = 0;
  while (i + 2 < p.length && p[i + 1]!.s < s) i++;
  const a = p[i]!, b = p[i + 1] ?? a;
  const L = Math.max(1e-6, b.s - a.s);
  const t = Math.max(0, Math.min(1, (s - a.s) / L));
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
  return { x: a.x + dx * t, z: a.z + dz * t, tx: dx / d, tz: dz / d, surface: a.surface + (b.surface - a.surface) * t };
}

function clearOf(env: BankEnv, river: BankRiver, x: number, z: number, r: number): boolean {
  for (const b of env.bridges) if (Math.hypot(b.x - x, b.z - z) < BANKS.bridgeClear + river.width / 2 + r) return false;
  for (const k of env.keep) if (Math.hypot(k.x - x, k.z - z) < k.r + r) return false;
  if (env.inLake) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (env.inLake(x + dx * BANKS.lakeClear, z + dz * BANKS.lakeClear)) return false;
  return !env.road(x, z);
}

/** The gradient (m of fall per m) of a river round distance s. */
export function gradeAt(r: BankRiver, s: number): number {
  const a = riverAtS(r, Math.max(0, s - 10)), b = riverAtS(r, Math.min(r.pts[r.pts.length - 1]!.s, s + 10));
  return Math.max(0, (a.surface - b.surface) / 20);
}

export function boulders(env: BankEnv): Boulder[] {
  const out: Boulder[] = [];
  for (const r of env.rivers) {
    const end = r.pts[r.pts.length - 1]!.s;
    for (let s = BANKS.step, k = 0; s < end - BANKS.step; s += BANKS.step, k++) {
      const g = gradeAt(r, s);
      const rate = Math.min(BANKS.boulderMax, BANKS.boulderBase + BANKS.boulderPerGrade * g);
      if (hash01(r.id, k * 5 + 1) > rate * BANKS.step) continue;
      const c = riverAtS(r, s + hash01(r.id, k * 5 + 2) * BANKS.step);
      // across the channel, mostly off the centre line (a boulder in a 5 m stream leaves room to wade past)
      const across = (hash01(r.id, k * 5 + 3) * 2 - 1) * r.width * 0.36;
      const x = c.x - c.tz * across, z = c.z + c.tx * across;
      const rad = BANKS.rMin + (BANKS.rMax - BANKS.rMin) * hash01(r.id, k * 5 + 4) * (0.6 + Math.min(0.4, g * 4));
      if (!clearOf(env, r, x, z, rad)) continue;
      if (out.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + rad + 0.6)) continue;
      out.push({ river: r.id, x, z, surface: c.surface, r: rad, flow: Math.atan2(c.tx, c.tz), foam: Math.min(1, 0.35 + g * 6), rot: hash01(r.id, k * 5 + 5) * Math.PI * 2 });
    }
  }
  return out;
}

/** Gravel bars on the inside of the river's bends, just at the waterline. */
export function gravelBars(env: BankEnv): GravelBar[] {
  const out: GravelBar[] = [];
  for (const r of env.rivers) {
    const p = r.pts;
    let lastS = -Infinity;
    for (let i = BANKS.bendSpan; i + BANKS.bendSpan < p.length; i++) {
      const a = p[i - BANKS.bendSpan]!, m = p[i]!, b = p[i + BANKS.bendSpan]!;
      const t0 = Math.atan2(m.x - a.x, m.z - a.z), t1 = Math.atan2(b.x - m.x, b.z - m.z);
      let turn = t1 - t0;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      if (Math.abs(turn) < BANKS.bendRad || m.s - lastS < BANKS.barGap) continue;
      const c = riverAtS(r, m.s);
      // turning toward +yaw (atan2(x, z) grows) bends toward the right-hand normal (tz, −tx); the inside is that side
      const side = turn > 0 ? 1 : -1;
      const nx = c.tz * side, nz = -c.tx * side;
      const wide = 2.4 + hash01(r.id, i * 3 + 1) * 1.4;
      // a shingle spit at the waterline: its inner half over the shallows, its outer half running into the bank
      const off = r.width / 2 - wide * 0.1;
      const x = c.x + nx * off, z = c.z + nz * off;
      const len = 6 + hash01(r.id, i * 3 + 2) * 5 + Math.min(4, Math.abs(turn) * 4);
      if (!clearOf(env, r, x, z, len / 2)) continue;
      out.push({ river: r.id, x, z, surface: c.surface, flow: Math.atan2(c.tx, c.tz), len, wide });
      lastS = m.s;
    }
  }
  return out;
}
