/**
 * NIGHT-LIFE (COMBAT, claude5) — small real night life around the light. Pure; no three.js.
 *
 * - Moths: at night moths spiral round every light (camp, campfires, furnaces, village centres, the story lantern, a
 *   player's hand lantern) in erratic loops, wings flashing pale in the light; none in rain (they shelter).
 * - Frogs: along the water's edge at night frogs' eyes shine green-gold back at the lantern (frogs have a tapetum-like
 *   reflective layer); a frog dives with a small splash when someone comes within a few metres and is back much later.
 * - Quiet places: no wolf-spider sparkles inside the camp and village light (people, fires, trampled ground).
 */
import { hash01 } from './eyeshine-model.ts';

export interface LightSpot {
  x: number;
  z: number;
  r: number;
  /** the hand lantern of a player (it walks; its moths follow it) */
  hand?: boolean;
}

export const MOTH = { max: 40, c: 0xf4ecd8, size: 0.45 } as const;

export interface Moth {
  x: number;
  /** height above the light's ground */
  h: number;
  z: number;
  a: number;
}

/** How many moths a light draws: a hand lantern 2, a campfire 4, a village 6. */
export const mothsFor = (s: LightSpot): number => (s.hand ? 2 : Math.max(2, Math.min(6, Math.round(s.r / 2.4))));

/**
 * Moths round `lights` at time `t` (s); `dark` 0..1; `rain`: none. `out` cleared and filled (≤ MOTH.max). Each moth has
 * its own loop: radius 0.4–1.4 m, height 0.9–2.1 m (camp / village: 0.6 m wider, 1.2 m higher; a hand lantern ~1.2 m), speed and direction, with a jittery flutter.
 */
export function moths(lights: readonly LightSpot[], dark: number, rain: boolean, t: number, out: Moth[]): Moth[] {
  out.length = 0;
  if (dark < 0.3 || rain) return out;
  for (let li = 0; li < lights.length; li++) {
    const L = lights[li];
    const n = mothsFor(L);
    // a fixed light keys its moths by place (stable across frames and list order); a hand lantern by its index
    const key = L.hand ? 7001 + li : Math.round(L.x * 3) * 31 + Math.round(L.z * 3);
    for (let i = 0; i < n; i++) {
      if (out.length >= MOTH.max) return out;
      const ph = hash01(key, i) * 6.283;
      const dir = hash01(key, i + 50) < 0.5 ? -1 : 1;
      const w = dir * (1.6 + 2.4 * hash01(key, i + 100));
      // a camp / village light hangs over tents and roofs: its moths loop higher and wider
      const big = !L.hand && L.r >= 9;
      const r0 = 0.4 + 1.0 * hash01(key, i + 150) + (big ? 0.6 : 0);
      const h0 = L.hand ? 1.15 + 0.4 * hash01(key, i + 200) : 0.9 + 1.2 * hash01(key, i + 200) + (big ? 1.2 : 0);
      const rr = r0 + 0.3 * Math.sin(t * 3.1 + ph * 2);
      const ang = ph + t * w + 0.4 * Math.sin(t * 7.3 + ph);
      const flap = 0.55 + 0.45 * Math.abs(Math.sin(t * 28 + ph * 3));
      out.push({
        x: L.x + Math.cos(ang) * rr,
        z: L.z + Math.sin(ang) * rr,
        h: h0 + 0.35 * Math.sin(t * 2.3 + ph) + 0.06 * Math.sin(t * 23 + ph * 5),
        a: Math.min(1, dark) * flap,
      });
    }
  }
  return out;
}

export const FROG = { cell: 2.2, reach: 16, p: 0.3, max: 16, c: 0xd9ef7a, gap: 0.03, size: 0.75, dive: 3, back: 45, below: 0.3, above: 0.1 } as const;

export interface FrogSpot {
  key: number;
  x: number;
  z: number;
}

const cellKey = (i: number, j: number): number => (i & 0xffff) * 65536 + (j & 0xffff);

/**
 * Frog places near (`hx`, `hz`): fixed hash cells within FROG.reach whose jittered point lies at the water's edge
 * (ground from `FROG.below` under to `FROG.above` over `waterY`). `heightAt` is the ground. Nearest first, ≤ FROG.max.
 */
export function frogSpots(hx: number, hz: number, waterY: number, heightAt: (x: number, z: number) => number): FrogSpot[] {
  const C = FROG.cell;
  const R = FROG.reach;
  const out: (FrogSpot & { d: number })[] = [];
  for (let i = Math.floor((hx - R) / C); i <= Math.floor((hx + R) / C); i++) {
    for (let j = Math.floor((hz - R) / C); j <= Math.floor((hz + R) / C); j++) {
      if (hash01(i + 5003, j - 77) > FROG.p) continue;
      const x = (i + 0.2 + 0.6 * hash01(j, i + 3001)) * C;
      const z = (j + 0.2 + 0.6 * hash01(i + 1201, j)) * C;
      const d = Math.hypot(x - hx, z - hz);
      if (d > R) continue;
      const gy = heightAt(x, z);
      if (gy < waterY - FROG.below || gy > waterY + FROG.above) continue;
      out.push({ key: cellKey(i, j), x, z, d });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, FROG.max).map(({ key, x, z }) => ({ key, x, z }));
}

/** Frog eyeshine 0..1 at `dist` m from the camera at darkness `dark` (they shine from all round: eyes on top). */
export function frogShine(dist: number, dark: number): number {
  if (dark <= 0.05 || dist > FROG.reach || dist < 1) return 0;
  const t = Math.max(0, Math.min(1, (dist - FROG.reach * 0.6) / (FROG.reach * 0.4)));
  return dark * (1 - t * t * (3 - 2 * t)) * 0.85;
}

/** Inside a camp / village light (r ≥ 8 m; not a hand lantern) — no spider sparkles there. */
export function quietAt(lights: readonly LightSpot[], x: number, z: number): boolean {
  for (const L of lights) if (!L.hand && L.r >= 8 && Math.hypot(x - L.x, z - L.z) < L.r * 0.85) return true;
  return false;
}
