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

const DRY: WaterHit = { kind: 'dry', source: null, surface: NaN, depth: 0 };

export function classifyDepth(depth: number, swimDepth: number): WaterKind {
  if (!(depth > 0.05)) return 'dry';
  if (depth <= SHALLOW_MAX) return 'shallow';
  if (depth <= swimDepth) return 'ford';
  return 'deep';
}

/** Water at (x, z). `swimDepth` comes from BALANCE.swim.swimDepth (1.3 m). */
export function waterAt(c: HeightContext, x: number, z: number, swimDepth: number): WaterHit {
  const ground = c.heightAt(x, z);
  let best: WaterHit = DRY;
  if (Math.hypot(x - c.lake.x, z - c.lake.z) < c.lakeRadius) {
    const depth = c.waterLevel - ground;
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
 * Returns 'rescued' when a Family rescue moved the player (the caller shows a toast).
 */
export function applyWater2(p: Walker, v: Air, c: HeightContext, dt: number, rules: SwimRules, hardcore: boolean): 'rescued' | null {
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
    } else if (hit.kind === 'ford' && p.grounded) {
      // wading: keep FORD_SPEED of this step's horizontal move
      p.position.x -= p.velocity.x * dt * (1 - FORD_SPEED);
      p.position.z -= p.velocity.z * dt * (1 - FORD_SPEED);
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
    return 'rescued';
  }
  return null;
}
