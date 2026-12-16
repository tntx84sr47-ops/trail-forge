/**
 * DUSK-BATS (COMBAT, claude5) — ambient bats (not the cave_bat creature): at dusk they leave their roosts and hunt
 * insects over water and round lights (where NIGHT-LIFE's moths gather), in quick erratic loops and zig-zags, wings
 * beating ~9 times a second. Most at dusk, a few through the night, a short return at dawn, none by day or in rain
 * (field notes on pipistrelles / noctules). Pure; closed-form flight (no state), so any client draws the same bats.
 */
import { hash01 } from './eyeshine-model.ts';

/** span m (drawn at 1.3×: a noctule-sized bat that reads at 10–20 m). */
export const BAT = { max: 10, perHaunt: 2, hz: 9, span: 0.42, minH: 2.2, maxH: 7, reach: 70 } as const;

/** 0..1 how many bats are out at time of day `tod` (0.5 noon): peak just after sunset, some at night, a little at dawn. */
export function batActivity(tod: number, rain: boolean): number {
  if (rain) return 0;
  const t = ((tod % 1) + 1) % 1;
  const bell = (c: number, w: number) => Math.max(0, 1 - ((t - c) / w) ** 2);
  const night = t > 0.82 || t < 0.18 ? 0.3 : 0;
  return Math.min(1, Math.max(night, bell(0.785, 0.05), 0.5 * bell(0.205, 0.035)));
}

export interface Haunt {
  x: number;
  z: number;
  /** ground / water height there */
  y: number;
  water: boolean;
}

export interface Bat {
  x: number;
  y: number;
  z: number;
  /** heading (atan2 x, z) */
  yaw: number;
  /** bank angle (rad) in the turns */
  bank: number;
  /** wing beat -1..1 */
  flap: number;
}

/** A haunt's stable key (by place on a 4 m grid). */
const keyOf = (h: Haunt): number => Math.round(h.x / 4) * 7919 + Math.round(h.z / 4);

function at(h: Haunt, k: number, i: number, t: number): [number, number, number] {
  const R = (h.water ? 5 : 3) + 3 * hash01(k, i + 11);
  const w1 = 0.5 + 0.5 * hash01(k, i + 21);
  const w2 = 1.3 + 0.9 * hash01(k, i + 31);
  const p1 = hash01(k, i + 41) * 6.283;
  const p2 = hash01(k, i + 51) * 6.283;
  const h0 = BAT.minH + (BAT.maxH - BAT.minH - 1.5) * hash01(k, i + 61);
  // a wide loop + a tighter one + a quick zig-zag (a turn after an insect)
  const x = h.x + R * Math.sin(w1 * t + p1) + 0.55 * R * Math.sin(w2 * t + p2) + 0.5 * Math.sin(5.3 * t + p2);
  const z = h.z + R * Math.cos(w1 * t + p1 * 1.3) + 0.55 * R * Math.cos(w2 * t * 1.1 + p1) + 0.5 * Math.cos(4.7 * t + p1);
  const y = h.y + h0 + 0.9 * Math.sin(0.8 * w2 * t + p1) + 0.35 * Math.sin(6.1 * t + p2);
  return [x, y, z];
}

/**
 * Bats out at time `t` (s) for `haunts` (nearest first), with `activity` 0..1. `out` cleared and filled. Count =
 * round(BAT.max · activity), shared out BAT.perHaunt per haunt in order.
 */
export function bats(haunts: readonly Haunt[], activity: number, t: number, out: Bat[]): Bat[] {
  out.length = 0;
  const n = Math.round(BAT.max * Math.max(0, Math.min(1, activity)));
  if (n === 0) return out;
  for (const h of haunts) {
    const k = keyOf(h);
    for (let i = 0; i < BAT.perHaunt && out.length < n; i++) {
      const [x, y, z] = at(h, k, i, t);
      const [x2, , z2] = at(h, k, i, t + 0.05);
      const [x3, , z3] = at(h, k, i, t + 0.1);
      const yaw = Math.atan2(x2 - x, z2 - z);
      const yaw2 = Math.atan2(x3 - x2, z3 - z2);
      let turn = yaw2 - yaw;
      if (turn > Math.PI) turn -= 2 * Math.PI;
      if (turn < -Math.PI) turn += 2 * Math.PI;
      const bank = Math.max(-0.9, Math.min(0.9, -turn * 4));
      out.push({ x, y, z, yaw, bank, flap: Math.sin(t * BAT.hz * 6.283 + hash01(k, i + 71) * 6.283) });
    }
    if (out.length >= n) break;
  }
  return out;
}
