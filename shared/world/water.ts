/**
 * T-36 W5 — water of world v2: where it is, how deep, and what that means for walking.
 *
 * Sources: the lake (surface = waterLevel, inside the lake radius) and the rivers of the v2 model (surface and depth
 * from `riverAt`). Low ground elsewhere is dry land (the client draws water only for the lake and the river ribbons).
 *
 * Classes (depth = surface - ground):
 *  - dry:     no water here (or depth <= 0.05 m)
 *  - shallow: <= 0.35 m — splashes, normal walking
 *  - ford:    <= FORD_MAX (0.9 m) — wading, slower
 *  - deep:    > swimDepth (1.3 m, BALANCE.swim) — swimming; between FORD_MAX and swimDepth is still 'ford' (chest-deep wade)
 * A bridge deck over a river counts as dry (the player walks on the deck height the model gives, not in the channel).
 * Pure and deterministic; no RNG.
 */
import type { HeightContext } from '../terrain.ts';
import type { Bridge } from './roads.ts';
import type { River } from './rivers.ts';
import { leftRiver, poolCalm, riverAirStep } from './warm-pool.ts';
import { divingStone, onDivingStone } from './diving-stone.ts';

export type WaterKind = 'dry' | 'shallow' | 'ford' | 'deep';
export type WaterSource = 'lake' | 'river' | null;
export interface WaterHit {
  kind: WaterKind;
  source: WaterSource;
  /** Water surface height (NaN when dry). */
  surface: number;
  /** Water depth over the ground (0 when dry). */
  depth: number;
}

export const SHALLOW_MAX = 0.35;
export const FORD_MAX = 0.9;
/** Walking speed factor in a ford (wading); shallow water does not slow. */
export const FORD_SPEED = 0.6;

/**
 * W36 (S-521ec22): a gentle river current. A swimmer in a v2 river drifts downstream at RIVER_CURRENT m/s in mid-river,
 * RIVER_EDGE_SHARE of that at the bank (swimming is ~2.8 m/s, so upstream is still easy). Wading through a ford, the
 * current leans on you with up to RIVER_FORD_SHARE of it, by depth (all v2 rivers are fords, ≤ 0.9 m): crossing a 5–8 m
 * river you come out ~0.5–1 m downstream. The lake, shallows (≤ 0.35 m), bridges and boats: none.
 */
export const RIVER_CURRENT = 0.5;
export const RIVER_EDGE_SHARE = 0.4;
/** Wading: at most this share of the current (at FORD_MAX depth; less in shallower water). Every v2 river is a ford today. */
export const RIVER_FORD_SHARE = 0.5;

/** W36/W37: the river current at (x, z) in m/s (zero off the rivers): downstream, strongest mid-river. */
export function riverCurrentAt(c: HeightContext, x: number, z: number): { x: number; z: number } {
  const rv = c.world2?.riverAt(x, z);
  if (!rv || !(rv.depth > 0.05)) return { x: 0, z: 0 };
  const f = riverFlow(rv.river, x, z);
  const mid = 1 - Math.min(1, rv.d / Math.max(0.5, rv.river.width / 2));
  const v = RIVER_CURRENT * (RIVER_EDGE_SHARE + (1 - RIVER_EDGE_SHARE) * mid);
  return { x: f.ux * v, z: f.uz * v };
}

/** W36: move a body in river water downstream by `share` of the current. */
function riverPush(p: { position: { x: number; z: number } }, c: HeightContext, dt: number, share: number): void {
  if (!(share > 0)) return;
  const v = riverCurrentAt(c, p.position.x, p.position.z);
  const k = Math.min(1, share) * dt;
  p.position.x += v.x * k;
  p.position.z += v.z * k;
}

/** Downstream unit direction of `river` at (x, z): the course of its nearest segment (points run source → outlet). */
export function riverFlow(river: River, x: number, z: number): { ux: number; uz: number } {
  let best = Infinity;
  let ux = 0;
  let uz = 0;
  const pts = river.pts;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const l2 = abx * abx + abz * abz;
    if (!(l2 > 0)) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / l2));
    const d = Math.hypot(x - a.x - abx * t, z - a.z - abz * t);
    if (d < best) {
      best = d;
      const l = Math.sqrt(l2);
      ux = abx / l;
      uz = abz / l;
    }
  }
  return { ux, uz };
}

const DRY: WaterHit = { kind: 'dry', source: null, surface: NaN, depth: 0 };

export function classifyDepth(depth: number, swimDepth: number): WaterKind {
  if (!(depth > 0.05)) return 'dry';
  if (depth <= SHALLOW_MAX) return 'shallow';
  if (depth <= swimDepth) return 'ford';
  return 'deep';
}

/** Water at (x, z). `swimDepth` comes from BALANCE.swim.swimDepth (1.3 m). */
export function waterAt(c: HeightContext, x: number, z: number, swimDepth: number): WaterHit {
  let best: WaterHit = DRY;
  if (Math.hypot(x - c.lake.x, z - c.lake.z) < c.lakeRadius) {
    // Only the lake uses the live ground height; riverAt computes its own depth.
    const depth = c.waterLevel - c.heightAt(x, z);
    if (depth > 0.05) best = { kind: classifyDepth(depth, swimDepth), source: 'lake', surface: c.waterLevel, depth };
  }
  const w = c.world2;
  if (w) {
    const rv = w.riverAt(x, z);
    // on a bridge deck the river is under your feet, not around them
    if (rv && rv.depth > 0.05 && rv.depth > best.depth && !bridgeDeckAt(c, x, z)) {
      best = { kind: classifyDepth(rv.depth, swimDepth), source: 'river', surface: rv.surface, depth: rv.depth };
    }
  }
  return best;
}

/** The bridge whose deck rectangle (length x width, along its yaw) contains (x, z), if any. */
export function bridgeDeckAt(c: HeightContext, x: number, z: number): Bridge | null {
  const w = c.world2;
  if (!w) return null;
  for (const b of w.bridges) {
    const dx = x - b.x;
    const dz = z - b.z;
    if (dx * dx + dz * dz > (b.length / 2 + b.width) ** 2) continue;
    const along = dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw);
    const across = dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw);
    if (Math.abs(along) <= b.length / 2 && Math.abs(across) <= b.width / 2) return b;
  }
  return null;
}

/** Height a walker stands on: the bridge deck where there is one, else the ground (the riverbed under a bridge stays
 *  carved for the river mesh, so physics must not use plain heightAt there). */
export function walkGroundAt(c: HeightContext, x: number, z: number): number {
  const h = c.heightAt(x, z);
  const b = bridgeDeckAt(c, x, z);
  return b ? Math.max(h, b.y) : h;
}

/** Minimal player / vitals shape the water step touches (GameState slices). */
interface Walker {
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  grounded: boolean;
  crouching: boolean;
  mounted: boolean;
  inWater: boolean;
  swimming?: boolean;
}
interface Air {
  hp: number;
  breath?: number;
  maxBreath?: number;
}
export interface SwimRules {
  swimDepth: number;
  /** Air regained per second with the head out of the water (BALANCE.swim; W60 river air). */
  breathRegenPerSec?: number;
}

/** Nearest dry, off-river ground from (x, z): a spiral of 2 m steps up to 120 m (deterministic). */
export function nearestBank(c: HeightContext, x: number, z: number, swimDepth: number): { x: number; z: number } {
  const dry = (px: number, pz: number) => waterAt(c, px, pz, swimDepth).kind === 'dry' && c.heightAt(px, pz) > c.waterLevel + 0.3;
  if (dry(x, z)) return { x, z };
  for (let r = 2; r <= 120; r += 2) {
    const n = Math.max(8, Math.round((r * Math.PI) / 2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (dry(px, pz)) return { x: px, z: pz };
    }
  }
  return { x: c.camp.x, z: c.camp.z };
}

/**
 * T-36 W5 v2 water step, after the movement/ground step and before the air step of create-game:
 *  - bridge deck: stand on it (the carved riverbed under a story bridge is not the floor);
 *  - river: deep = swim (clamped between the bed and the river surface), ford = wade at FORD_SPEED, shallow = splash;
 *    the lake keeps the original rules;
 *  - Family/Classic: the moment the air runs out in deep water -> climb out on the nearest bank (no hp or items lost).
 *    Hardcore keeps the original drowning rules.
 *  - W60: river swimming spends air by the river's own surface; the swimming hole is warm in gentle worlds (warm-pool.ts).
 * Returns 'rescued' when a Family rescue moved the player, 'warm' the moment they swim into the warm pool (the caller
 * shows a toast for either).
 */
export function applyWater2(p: Walker, v: Air, c: HeightContext, dt: number, rules: SwimRules, hardcore: boolean): 'rescued' | 'warm' | null {
  const foot = p.crouching ? 0.7 : 1.0;
  const deck = bridgeDeckAt(c, p.position.x, p.position.z);
  if (deck && p.position.y < deck.y + foot + 0.6) {
    if (p.position.y <= deck.y + foot) {
      p.position.y = deck.y + foot;
      if (p.velocity.y < 0) p.velocity.y = 0;
      p.grounded = true;
    }
    p.swimming = false;
    p.inWater = false;
    return null;
  }
  // W63 (S-c6f903c): the flat diving stone by the swimming hole — stand on its top; a swimmer at the surface climbs
  // onto it (a diver deep under the lip passes below)
  const stone = divingStone(c.world2);
  if (stone && onDivingStone(stone, p.position.x, p.position.z) && p.position.y < stone.y + foot + 0.6 && p.position.y > stone.y - 1.2) {
    if (p.position.y <= stone.y + foot) {
      p.position.y = stone.y + foot;
      if (p.velocity.y < 0) p.velocity.y = 0;
      p.grounded = true;
    }
    p.swimming = false;
    p.inWater = false;
    leftRiver(p);
    return null;
  }
  const hit = waterAt(c, p.position.x, p.position.z, rules.swimDepth);
  if (hit.source === 'river') {
    const ground = hit.surface - hit.depth;
    p.inWater = p.position.y < hit.surface + 1.0;
    if (hit.kind === 'deep' && !p.mounted) {
      p.swimming = true;
      p.grounded = false;
      const minY = ground + 0.6;
      const maxY = hit.surface + 0.25;
      if (p.position.y < minY) {
        p.position.y = minY;
        if (p.velocity.y < 0) p.velocity.y = 0;
      }
      if (p.position.y > maxY) {
        p.position.y = maxY;
        if (p.velocity.y > 0) p.velocity.y = 0;
      }
      riverPush(p, c, dt, poolCalm(c.world2?.pool, p.position.x, p.position.z)); // W36; W60: still water in the swimming hole
    } else if (hit.kind === 'ford' && p.grounded) {
      // wading: keep FORD_SPEED of this step's horizontal move
      p.position.x -= p.velocity.x * dt * (1 - FORD_SPEED);
      p.position.z -= p.velocity.z * dt * (1 - FORD_SPEED);
      riverPush(p, c, dt, (RIVER_FORD_SHARE * hit.depth) / FORD_MAX); // W36: knee- to waist-deep water leans on you
    }
  }
  if (!hardcore && p.swimming && v.breath != null && v.breath <= dt) {
    const bank = nearestBank(c, p.position.x, p.position.z, rules.swimDepth);
    p.position.x = bank.x;
    p.position.z = bank.z;
    p.position.y = walkGroundAt(c, bank.x, bank.z) + foot;
    p.velocity.x = p.velocity.y = p.velocity.z = 0;
    p.swimming = false;
    p.inWater = false;
    p.grounded = true;
    v.breath = v.maxBreath ?? 20;
    leftRiver(p);
    return 'rescued';
  }
  if (hit.source === 'river' && p.swimming) {
    if (riverAirStep(p, v, hit.surface, c.waterLevel, c.world2?.pool, dt, rules.breathRegenPerSec ?? 6, hardcore)) return 'warm';
  } else leftRiver(p);
  return null;
}
