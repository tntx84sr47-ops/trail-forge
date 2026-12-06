/**
 * COMBAT RANGED-1 R2 — the short bow: draw, hold to steady, loose (docs/combat/RANGED-1.md §4). Pure + deterministic.
 *
 * Hold Fire = nock and draw (the shared aim clock of ranged.ts), release = loose. What the loose gives:
 * - draw d = held time / full draw time; full draw takes 0.9 s at mastery 0, 0.5 s at mastery 1; a loose under d 0.3
 *   puts the arrow back (nothing spent);
 * - holding at full draw steadies the aim: the cone shrinks to ×0.5 over 0.8 s; after 2.5 s (+1.5 s × m) the arm
 *   starts to shake and the cone grows again (+0.4 per second, up to ×1.5);
 * - speed and Hardcore damage grow with d and m; the cone narrows with m; moving widens it (sling-spin moveSpread).
 * Family / Classic shoot blunt arrows: stagger + calm (Family at 0.6×), animals only scared; Hardcore arrows harm mobs
 * (rangedHit) and stick in bodies (client C-B2c). Ammo: `blunt_arrow` (gentle) / `arrow` (Hardcore) once ITEMS has
 * them (until then the quiver is free); Family never spends. Practice: the same table as the sling, key 'bow'.
 */
import rangedJson from '../../data/ranged.json';
import { ITEMS } from '../data.ts';
import type { GameEvent, GameState, Projectile } from '../types.ts';
import { HIT_AMOUNT } from './bosses.ts';
import { hitMobAt, type CombatEnv } from './mobs.ts';
import { rangedHeld } from './ranged.ts';
import { gentle } from './rules.ts';
import { MASTERY, SHOT_H, SHOT_R, STONE_FEAR_ARROW, addPractice, masteryOf, moveSpread, sweepHit } from './sling-spin.ts';
import { rangedHit } from './strike.ts';
import { heldGradeMul } from './gear-grade.ts';

export const BOW = rangedJson.charge.bow;

/** Seconds to full draw for mastery m. */
export const fullDraw = (m: number): number => BOW.full0 - BOW.fullDrop * m;

/** Draw fraction 0..1 after t s held. */
export const drawFrac = (t: number, m: number): number => Math.max(0, Math.min(1, t / fullDraw(m)));

/** Seconds at full draw before the arm starts to shake. */
export const shakeAfter = (m: number): number => BOW.shake0 + BOW.shakeM * m;

/** Cone multiplier from holding: 1 while drawing, down to steadyMul after steadySec at full draw, then the shake. */
export function steadiness(t: number, m: number): number {
  const atFull = t - fullDraw(m);
  if (atFull <= 0) return 1;
  const shake = atFull - shakeAfter(m);
  if (shake > 0) return Math.min(BOW.shakeMax, BOW.steadyMul + BOW.shakeRate * shake);
  return 1 - (1 - BOW.steadyMul) * Math.min(1, atFull / BOW.steadySec);
}

export interface BowRelease {
  d: number;
  m: number;
  /** Cone multiplier from holding (1 drawing, 0.5 steady, up to 1.5 shaking). */
  steady: number;
  speed: number;
  /** Half-cone (degrees), movement included. */
  spread: number;
  /** Multiplier of HIT_AMOUNT.bow for the hit. */
  mul: number;
}

/** What a loose after t s of draw gives this member, moving at ground speed v. */
export function bowRelease(state: GameState, pid: string, t: number, v = 0): BowRelease {
  const m = masteryOf(state, pid, 'bow');
  const d = drawFrac(t, m);
  const steady = steadiness(t, m);
  const speed = BOW.v * (0.5 + 0.5 * d) * (0.85 + 0.15 * m);
  const spread = (BOW.spread0 - BOW.spreadDrop * m) * steady * moveSpread(state, v);
  const mul = d * (0.7 + 0.6 * m) * (state.familyMode ? BOW.familyCalm : 1);
  return { d, m, steady, speed, spread, mul };
}

/** The arrow this world shoots: blunt in Family / Classic, broadhead in Hardcore. */
export const arrowItem = (state: GameState): string => (gentle(state) ? 'blunt_arrow' : 'arrow');

/** Arrows in the quiver; Infinity while ITEMS has no such item yet, or in Family (never spent). */
export function arrowsOf(state: GameState): number {
  const id = arrowItem(state);
  if (state.familyMode || !(id in ITEMS)) return Infinity;
  let n = 0;
  for (const r of state.inventory) if (r.id === id && r.uid === undefined) n += r.qty;
  return n;
}

function spendArrow(state: GameState): void {
  if (arrowsOf(state) === Infinity) return;
  const id = arrowItem(state);
  const r = state.inventory.find((x) => x.id === id && x.uid === undefined && x.qty > 0);
  if (!r) return;
  r.qty -= 1;
  if (r.qty <= 0) state.inventory.splice(state.inventory.indexOf(r), 1);
}

/**
 * `fire` with the bow, before the reload clock resets (create-game hook). null = no loose (drawn under 0.3: the arrow
 * goes back; or the quiver is empty: toast), nothing spent. Else spends an arrow, counts practice, fx `bow:loose`.
 */
export function bowLoose(state: GameState, events: GameEvent[]): BowRelease | null {
  const pid = state.activeId;
  const p = state.player;
  const rel = bowRelease(state, pid, rangedHeld(state), Math.hypot(p.velocity.x, p.velocity.z));
  if (rel.d < BOW.minDraw) {
    events.push({ type: 'fx', name: 'ranged:draw', x: p.position.x, y: p.position.y + 1, z: p.position.z });
    return null;
  }
  if (arrowsOf(state) < 1) {
    events.push({ type: 'toast', key: 'toast.no_arrows' });
    return null;
  }
  spendArrow(state);
  rel.mul *= heldGradeMul(state, 'bow'); // CQ3: a better bow hits harder (ITEMS grade effect)
  addPractice(state, pid, 'bow', MASTERY.release);
  events.push({ type: 'fx', name: 'bow:loose', x: p.position.x, y: p.position.y + 1.5, z: p.position.z, d: Math.round(rel.d * 100) / 100, pid } as GameEvent);
  return rel;
}

/**
 * One tick of a flying arrow (projectile with tool 'bow'). Gentle worlds: a blunt arrow staggers (Family) and calms a
 * mob or boss; Hardcore: the arrow harms it (rangedHit). Animals are only scared, in every mode (hunting = owner
 * decision). True = it hit something (remove it).
 */
export function bowArrow(state: GameState, pr: Projectile, env: CombatEnv, dt = 0): boolean {
  const amount = (HIT_AMOUNT.bow ?? 32) * (pr.pw ?? 1);
  return sweepHit(pr, dt, (x, y, z) => {
    const hit = gentle(state) ? hitMobAt(state, x, y, z, 'sling', env, SHOT_R, amount, SHOT_H) : rangedHit(state, x, y, z, 'bow', env, amount, SHOT_R, SHOT_H);
    if (hit) {
      if (pr.owner) addPractice(state, pr.owner, 'bow', MASTERY.hit);
      return true;
    }
    for (const a of state.animals) {
      if (a.dead) continue;
      if (Math.hypot(a.x - x, a.z - z) < SHOT_R + 0.1 && Math.abs(a.y + 0.6 - y) < 1.6) {
        a.fear = Math.max(a.fear, STONE_FEAR_ARROW);
        if (pr.owner) addPractice(state, pr.owner, 'bow', MASTERY.hit);
        return true;
      }
    }
    return false;
  });
}

/** Is this held tool the bow? (string test: `bow` is not an ItemId until ITEMS adds the item) */
export const isBow = (tool: string | null | undefined): boolean => tool === 'bow';
