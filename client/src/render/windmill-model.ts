/**
 * GFX-WINDMILL — pure rules (no three.js): where the Meadow windmill stands and how its sails and cap move.
 * render/windmill.ts builds and draws it.
 *
 * The Meadow card promises «a mill» and «the hilltop wind reaches the mill first»; world-map.json has the discovery
 * `windmill_view` (a place to look AT the mill from). The mill stands on the most exposed gentle ground 50–140 m from that
 * view point, clear of the Meadow village, roads, water and other points of interest. A tower mill: the cap turns slowly
 * to put the sails into the wind; the sails turn faster in a stronger wind; in a storm the miller stops them and takes the
 * canvas off (as real millers did, or the sails run away and burn the brake).
 */

export const VIEW_ID = 'windmill_view';
/** The meadow region belongs to the Moontrail map (world-map.json regions[].mapId). */
export const MAP_ID = 'moontrail';
export const NEAR_M = 50;
export const FAR_M = 140;
export const VILLAGE_CLEAR = 22;
export const ROAD_CLEAR = 10;
export const POI_CLEAR = 14;
/** Footprint radius (m) and the most the ground may differ under it. */
export const FOOT_R = 3.4;
export const FOOT_SLOPE = 1.6;
/** Tower height (m), windshaft height, sail length from the hub (m). */
export const TOWER_H = 10.5;
export const HUB_Y = 11.2;
export const SAIL_LEN = 9;
/** Built within BUILD_M of the player, dropped beyond DROP_M. */
export const BUILD_M = 1200;
export const DROP_M = 1400;

export const windmillOn = (search: string): boolean => new URLSearchParams(search).get('windmill') !== '0';

export interface MillEnv {
  heightAt(x: number, z: number): number;
  roadAt(x: number, z: number): unknown;
  villages: readonly { x: number; z: number; radius: number }[];
  poi: readonly { id: string; x: number; z: number; radius?: number }[];
  water(x: number, z: number): boolean;
}
export interface MillSite { x: number; y: number; z: number; exposure: number }

/** Exposure of a spot: how far it stands above the ground around it (ring 40 m), plus a little for absolute height. */
export function exposure(h: (x: number, z: number) => number, x: number, z: number): number {
  let s = 0;
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; s += h(x + Math.sin(a) * 40, z + Math.cos(a) * 40); }
  return h(x, z) - s / 12 + 0.05 * h(x, z);
}

/** The mill's site near the view point (null if the view point is missing or nothing fits). */
export function millSite(env: MillEnv): MillSite | null {
  const view = env.poi.find((p) => p.id === VIEW_ID);
  if (!view) return null;
  let best: MillSite | null = null;
  for (let r = NEAR_M; r <= FAR_M; r += 10) {
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      const x = view.x + Math.sin(a) * r, z = view.z + Math.cos(a) * r;
      if (!fits(env, x, z)) continue;
      const e = exposure(env.heightAt, x, z);
      if (!best || e > best.exposure + 1e-9) best = { x, y: footY(env.heightAt, x, z), z, exposure: e };
    }
  }
  return best;
}

function footY(h: (x: number, z: number) => number, x: number, z: number): number {
  let y = h(x, z);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; y = Math.min(y, h(x + Math.sin(a) * FOOT_R, z + Math.cos(a) * FOOT_R)); }
  return y;
}

function fits(env: MillEnv, x: number, z: number): boolean {
  for (const v of env.villages) if (Math.hypot(v.x - x, v.z - z) < v.radius + VILLAGE_CLEAR) return false;
  for (const p of env.poi) if (p.id !== VIEW_ID && Math.hypot(p.x - x, p.z - z) < (p.radius ?? 8) + POI_CLEAR) return false;
  if (env.water(x, z)) return false;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    if (env.roadAt(x + Math.sin(a) * ROAD_CLEAR, z + Math.cos(a) * ROAD_CLEAR)) return false;
    if (env.water(x + Math.sin(a) * 8, z + Math.cos(a) * 8)) return false;
  }
  if (env.roadAt(x, z)) return false;
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const y = env.heightAt(x + Math.sin(a) * FOOT_R, z + Math.cos(a) * FOOT_R);
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  return hi - lo <= FOOT_SLOPE;
}

/** Sail speed target (rad/s) for the game's wind (0.05–0.45, +0.35 in a storm): ≈ 6–17 rpm; stopped in a storm. */
export function sailTarget(wind: number, weather: string): number {
  if (weather === 'storm') return 0;
  const rpm = 4 + 30 * Math.max(0, Math.min(0.6, wind));
  return (rpm * Math.PI * 2) / 60;
}
/** Canvas set on the sails (false = furled: bare lattice), i.e. not in a storm. */
export const canvasSet = (weather: string): boolean => weather !== 'storm';
/** Heavy sails spin up and brake slowly (tau 4 s). */
export const easeSail = (cur: number, target: number, dt: number): number => cur + (target - cur) * (1 - Math.exp(-Math.max(0, dt) / 4));

/** Cap yaw (atan2(x, z) of the sails' facing) that puts the sails into a wind blowing toward (dx, dz). */
export const capTarget = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
/** The cap is winched round slowly: at most CAP_RATE rad/s, the short way. */
export const CAP_RATE = 0.12;
export function turnCap(cur: number, target: number, dt: number): number {
  let d = target - cur;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const step = CAP_RATE * Math.max(0, dt);
  return Math.abs(d) <= step ? target : cur + Math.sign(d) * step;
}
