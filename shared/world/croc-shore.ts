/**
 * Where the lake's real shoreline is, per direction from the lake centre (owner request 2026-12-06, via LEAD): crocodiles
 * sun themselves on the bank right at the water, so a scared one slips in after a metre or two instead of running
 * ~50 m over dry land (the old fixed r = 94 ring sat 5–9 m above the water in v1).
 *
 * `bankR(env, ang)`: marching out from the centre, the first radius inside the lake disc where the ground rises out of
 * the water and stays above it for 2 m; null where the water reaches the edge of the lake disc (an outflow, a pit).
 * Cached per terrain in 720 lazily filled directions, refined along the exact direction. Pure; same on server and
 * client.
 */
export interface ShoreEnv {
  lake: { x: number; z: number };
  lakeRadius: number;
  waterLevel: number;
  heightAt: (x: number, z: number) => number;
}

const DIRS = 720;
const STEP = 0.5;
/** Sunning band: from just at the waterline to this far up the bank. */
export const BED_BAND = { inner: -0.5, outer: 4 } as const;

const cache = new WeakMap<ShoreEnv['heightAt'], { key: string; r: Map<number, number | null> }>();

const dryAt = (env: ShoreEnv, c: number, s: number, r: number) =>
  env.heightAt(env.lake.x + c * r, env.lake.z + s * r) >= env.waterLevel + 0.15;

function march(env: ShoreEnv, ang: number): number | null {
  const c = Math.cos(ang), s = Math.sin(ang);
  let sawWater = false;
  for (let r = 2; r < env.lakeRadius; r += STEP) {
    if (!dryAt(env, c, s, r)) { sawWater = true; continue; }
    if (sawWater && dryAt(env, c, s, r + 1) && dryAt(env, c, s, r + 2)) return r;
  }
  return null;
}

/**
 * The bucket's radius is for its own direction; between buckets the bank can bend a little: walk from it to the real
 * water edge along this exact direction (a few samples).
 */
function refine(env: ShoreEnv, ang: number, r0: number): number {
  const c = Math.cos(ang), s = Math.sin(ang);
  let r = r0;
  if (dryAt(env, c, s, r)) {
    for (let k = 0; k < 16 && r > 2 && dryAt(env, c, s, r - STEP); k++) r -= STEP;
    return r;
  }
  for (let k = 0; k < 16 && !dryAt(env, c, s, r); k++) r += STEP;
  return r;
}

/** Bank radius from the lake centre in direction `ang` (atan2(dz, dx)); null = no bank inside the lake disc there. */
export function bankR(env: ShoreEnv, ang: number): number | null {
  const key = `${env.lake.x},${env.lake.z},${env.waterLevel},${env.lakeRadius}`;
  let hit = cache.get(env.heightAt);
  if (!hit || hit.key !== key) cache.set(env.heightAt, (hit = { key, r: new Map() }));
  const i = Math.round(((((ang / (Math.PI * 2)) % 1) + 1) % 1) * DIRS) % DIRS;
  let r = hit.r.get(i);
  if (r === undefined) hit.r.set(i, (r = march(env, (i / DIRS) * Math.PI * 2)));
  return r === null ? null : refine(env, ang, r);
}

/** The shoreline radius used for walking home: the bank, or the edge of the lake disc where there is none. */
export function shoreR(env: ShoreEnv, ang: number): number {
  return bankR(env, ang) ?? env.lakeRadius;
}

/** The direction nearest to `ang` (within ±1.2 rad) that has a bank; null if none. */
export function nearestBankAng(env: ShoreEnv, ang: number): number | null {
  for (let k = 0; k <= 48; k++) {
    for (const sgn of k ? [1, -1] : [1]) {
      const a = ang + sgn * k * 0.025;
      if (bankR(env, a) !== null) return a;
    }
  }
  return null;
}

/** A sunning spot on the bank near direction `ang`, `k` = 0, 1, 2… a little further up for each extra croc in a bed. */
export function crocBed(env: ShoreEnv, ang: number, k = 0): { x: number; z: number; r: number } {
  const a = nearestBankAng(env, ang) ?? ang;
  const r = (bankR(env, a) ?? env.lakeRadius + 2) + 1 + k * 1.2;
  return { x: env.lake.x + Math.cos(a) * r, z: env.lake.z + Math.sin(a) * r, r };
}

/**
 * Keep a lounging croc on its band of bank. No teleport: it is pushed back to the nearest edge of the band and turned
 * back onto it; where there is no bank in its direction it walks (0.4 m a step at most) to the nearest bank. Returns
 * true when it was moved.
 */
export function keepOnBank(a: { x: number; z: number; yaw: number }, env: ShoreEnv): boolean {
  const dx = a.x - env.lake.x, dz = a.z - env.lake.z;
  const dist = Math.hypot(dx, dz) || 1;
  const ang = Math.atan2(dz, dx);
  const r0 = bankR(env, ang);
  if (r0 === null) {
    const b = nearestBankAng(env, ang);
    if (b === null) return false;
    const r = (bankR(env, b) ?? dist) + 1;
    const tx = env.lake.x + Math.cos(b) * r - a.x, tz = env.lake.z + Math.sin(b) * r - a.z;
    const d = Math.hypot(tx, tz) || 1;
    const step = Math.min(0.4, d);
    a.x += (tx / d) * step;
    a.z += (tz / d) * step;
    a.yaw = Math.atan2(tx, tz);
    return true;
  }
  const lo = r0 + BED_BAND.inner, hi = r0 + BED_BAND.outer;
  if (dist >= lo && dist <= hi) return false;
  const r = dist < lo ? lo : hi;
  const move = Math.min(0.4, Math.abs(dist - r));
  const nr = dist + Math.sign(r - dist) * move;
  a.x = env.lake.x + (dx / dist) * nr;
  a.z = env.lake.z + (dz / dist) * nr;
  a.yaw = dist < lo ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz); // turned back onto the bank (moves along sin/cos yaw)
  return true;
}
