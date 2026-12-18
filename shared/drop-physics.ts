/**
 * ITEMS I-B1 (physics P3) — item piles on the ground are physical: a drop is tossed out of its source on a ballistic arc,
 * bounces on the terrain, slides to a stop, never goes below the ground, and once it rests it merges with a resting pile of the
 * same plain item next to it. Unique rows (a dropped graded axe) never merge.
 *
 * It is a small deterministic integrator in the shared sim (no randomness, fixed sub-steps), so the room server, the host and
 * every guest compute the same positions and the server's copy is the authority (replicated state.drops). Jolt (WORLD W-A3)
 * is optional and async in this build, so drops do not depend on it; a Jolt body can replace `step` later behind this file.
 * Pickup is unchanged (create-game: walk over a drop after its short toss).
 * GFX-57: with the terrain context (lakes, v2 rivers) a drop that lands in water deeper than BUOY.minDepth either floats
 * (drop-buoyancy.ts: wood, fibre, cloth, leather …) — it rides the surface and a river carries it downstream until it
 * grounds in the shallows — or sinks and lies on the bottom (`sunk`). Floating piles never merge while they drift.
 */
import type { GameState, GroundDrop } from './types.ts';
import { sameOwner } from './combat/boss-pile.ts'; // ==== COMBAT ==== CQ4-4 owned boss piles
import type { HeightContext } from './terrain.ts';
import { riverCurrentAt, waterAt } from './world/water.ts';
import { BUOY, floats } from './drop-buoyancy.ts';

export type PhysDrop = GroundDrop & {
  /** Velocity, m/s. Present once the drop is physical. */
  vx?: number;
  vy?: number;
  vz?: number;
  /** Resting on the ground (no more integration). */
  rest?: boolean;
  /** GFX-57: resting on the water surface (drifts with a river's current). */
  float?: boolean;
  /** GFX-57: lying on the bottom under water. */
  sunk?: boolean;
  /** GFX-58: the water surface over a floating or sunk drop (for its splash, ripples and bubbles). */
  wy?: number;
};

export const DROP_PHYS = {
  g: 18, // m/s² — a little heavier than real so piles settle quickly and read well on a phone
  toss: 0.45, // s — first touchdown at the drop's target spot
  lift: 0.15, // m — pile centre above the ground
  bounce: 0.35, // vertical restitution
  friction: 0, // horizontal speed kept per bounce: 0 = a pile lands exactly where it was tossed and only hops (predictable spots)
  slide: 6, // 1/s — ground friction while sliding
  restSpeed: 0.35, // m/s — below this on the ground it rests
  maxFlight: 3, // s — anything still moving after this rests where it is
  sub: 1 / 60, // s — fixed sub-step
  mergeR: 0.8, // m — resting plain piles of one item closer than this merge
} as const;

type HeightAt = (x: number, z: number) => number;

/** GFX-57: the water a drop is in, or null on land / in shallows / without a context. */
function deepWater(ctx: HeightContext | undefined, x: number, z: number): { surface: number } | null {
  if (!ctx) return null;
  const w = waterAt(ctx, x, z, BUOY.swimDepth);
  return w.depth > BUOY.minDepth && w.surface === w.surface ? w : null;
}

/** GFX-57: what a drop comes down on: the ground, or the water surface for an item that floats. */
function floorOf(d: PhysDrop, heightAt: HeightAt, ctx?: HeightContext): number {
  const ground = heightAt(d.x, d.z) + DROP_PHYS.lift;
  if (!ctx || !floats(d.item)) return ground;
  const w = deepWater(ctx, d.x, d.z);
  return w ? Math.max(ground, w.surface - BUOY.sink) : ground;
}

/** Start the physics of a new drop: it leaves its source (fx, fy, fz) and first touches down at its target (x, z). */
function launch(d: PhysDrop, heightAt: HeightAt): void {
  const P = DROP_PHYS;
  const tx = d.x;
  const tz = d.z;
  const ty = heightAt(tx, tz) + P.lift;
  d.x = d.fx;
  d.z = d.fz;
  d.y = Math.max(d.fy, heightAt(d.fx, d.fz) + P.lift);
  d.vx = (tx - d.x) / P.toss;
  d.vz = (tz - d.z) / P.toss;
  d.vy = (ty - d.y + 0.5 * P.g * P.toss * P.toss) / P.toss;
  d.rest = false;
}

function step(d: PhysDrop, h: number, heightAt: HeightAt, ctx?: HeightContext): void {
  const P = DROP_PHYS;
  d.vy! -= P.g * h;
  d.x += d.vx! * h;
  d.y += d.vy! * h;
  d.z += d.vz! * h;
  const ground = floorOf(d, heightAt, ctx); // GFX-57: a floating item lands on the water
  if (d.y <= ground) {
    d.y = ground; // never below the terrain
    if (d.vy! < 0) {
      d.vy = -d.vy! * P.bounce;
      if (d.vy < 1) d.vy = 0; // too small to hop again: slide
      d.vx! *= P.friction;
      d.vz! *= P.friction;
    }
    if (d.vy === 0) {
      const k = Math.max(0, 1 - P.slide * h);
      d.vx! *= k;
      d.vz! *= k;
    }
    if (d.vy === 0 && Math.hypot(d.vx!, d.vz!) < P.restSpeed) settle(d, heightAt, ctx);
  }
}

function settle(d: PhysDrop, heightAt: HeightAt, ctx?: HeightContext): void {
  d.vx = 0;
  d.vy = 0;
  d.vz = 0;
  d.rest = true;
  place(d, heightAt, ctx);
}

/** GFX-57: put a resting drop on the ground, on the water (floats) or on the bottom (sinks). */
function place(d: PhysDrop, heightAt: HeightAt, ctx?: HeightContext): void {
  const ground = heightAt(d.x, d.z) + DROP_PHYS.lift;
  const w = deepWater(ctx, d.x, d.z);
  if (w && floats(d.item)) {
    d.y = Math.max(ground, w.surface - BUOY.sink);
    d.float = true;
    d.wy = w.surface;
    delete d.sunk;
    return;
  }
  d.y = ground;
  delete d.float;
  if (w) {
    d.sunk = true;
    d.wy = w.surface;
  } else {
    delete d.sunk;
    delete d.wy;
  }
}

/** GFX-57: a floating pile drifts with the river (a lake holds it still) and grounds where the water gets shallow. */
function drift(d: PhysDrop, dt: number, heightAt: HeightAt, ctx: HeightContext): void {
  const cur = riverCurrentAt(ctx, d.x, d.z);
  if (cur.x || cur.z) {
    d.x += cur.x * BUOY.drift * dt;
    d.z += cur.z * BUOY.drift * dt;
  }
  place(d, heightAt, ctx);
}

/** Plain stackable drop (a unique row keeps its own pile). */
const plain = (d: PhysDrop) => !d.row;
/** GFX-57: a drifting pile does not merge (it is moving). */
const still = (d: PhysDrop) => !d.float;

/** Advance every drop by dt: launch new ones, integrate the moving ones, merge the ones that just came to rest. */
export function stepDrops(state: GameState, dt: number, heightAt: HeightAt, terrain?: HeightContext): void {
  const drops = state.drops as PhysDrop[] | undefined;
  if (!drops?.length || !(dt > 0)) return;
  // GFX-57: water only from the context of the land the drops lie on (another map swaps heightAt: no stale lake there)
  const ctx = terrain && terrain.heightAt === heightAt ? terrain : undefined;
  const P = DROP_PHYS;
  const settled: PhysDrop[] = [];
  for (const d of drops) {
    if (d.vx === undefined) {
      if (d.t > 0) {
        // a drop from an older save: it already lies on the ground
        settle(d, heightAt, ctx);
        continue;
      }
      launch(d, heightAt);
    }
    if (d.rest) {
      if (d.float && ctx) {
        drift(d, dt, heightAt, ctx); // GFX-57
        if (!d.float) settled.push(d); // grounded in the shallows: may merge now
        continue;
      }
      // the ground can change under a resting pile (terrain edits): keep it on top, never inside
      const ground = heightAt(d.x, d.z) + P.lift;
      if (Math.abs(d.y - ground) > 1e-6) d.y = ground;
      continue;
    }
    const n = Math.max(1, Math.ceil(dt / P.sub));
    const h = dt / n;
    for (let i = 0; i < n && !d.rest; i++) step(d, h, heightAt, ctx);
    if (!d.rest && d.t + dt >= P.maxFlight) settle(d, heightAt, ctx);
    if (d.rest) settled.push(d);
  }
  // merge each pile that just came to rest into the nearest resting pile of the same plain item
  for (const d of settled) {
    if (!plain(d) || !still(d)) continue;
    let best: PhysDrop | null = null;
    let bestD: number = P.mergeR;
    for (const o of drops) {
      if (o === d || !o.rest || !plain(o) || !still(o) || o.item !== d.item) continue;
      if (!sameOwner(o, d)) continue; // ==== COMBAT ==== CQ4-4 never merge piles of different owners
      const dist = Math.hypot(o.x - d.x, o.z - d.z);
      if (dist < bestD) {
        bestD = dist;
        best = o;
      }
    }
    if (!best) continue;
    best.qty += d.qty;
    best.t = Math.min(best.t, d.t); // the merged pile lives as long as its newest part
    const i = drops.indexOf(d);
    if (i >= 0) drops.splice(i, 1);
  }
}
