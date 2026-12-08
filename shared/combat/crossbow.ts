/**
 * COMBAT K8c — the crossbow fires (ITEMS ask 2026-12-07: they ship the `crossbow` item and `bolt` ammo once it shoots).
 * Pure + deterministic.
 *
 * - Hardcore only: the crossbow harms, so a gentle world (Family / Classic) refuses the shot with the family-safe toast
 *   (no blunt bolts: ITEMS' recipe is Hardcore-only too). No gunpowder, no firearms: a spanned bow on a stock.
 * - No draw: the string is already spanned, so Aim + Fire shoots at once; the 2.6 s reload is spanning it again
 *   (data/ranged.json weapons.crossbow, enforced by ranged.ts like every tool).
 * - Steady by nature: a small cone (0.8°) that only movement widens; mastery does not change it. A flat, fast bolt
 *   (55 m/s, drag 0.04: C-B3 ballistics) that hits for HIT_AMOUNT.crossbow × the held crossbow's grade (CQ3).
 * - Ammo: one `crossbow_bolt` per shot once ITEMS has the item (until then the quiver is free); none left = toast, nothing spent.
 * - Animals are only scared, as with every shot (hunting = owner decision).
 */
import rangedJson from '../../data/ranged.json';
import { ITEMS } from '../data.ts';
import type { GameEvent, GameState, Projectile } from '../types.ts';
import { HIT_AMOUNT } from './bosses.ts';
import type { CombatEnv } from './mobs.ts';
import { gentle } from './rules.ts';
import { shownInMode } from '../mode-items.ts'; // S-6df9835 (WORLD for ITEMS)
import { SHOT_H, SHOT_R, STONE_FEAR_ARROW, moveSpread, sweepHit } from './sling-spin.ts';
import { rangedHit } from './strike.ts';
import { heldGradeMul } from './gear-grade.ts';

export const CROSSBOW = rangedJson.charge.crossbow;
export const BOLT = 'crossbow_bolt'; // LEAD 2026-12-07: item id `bolt` is the lightning HUD icon

/** Is this held tool the crossbow? (string test: not an ItemId until ITEMS adds the item) */
export const isCrossbow = (tool: string | null | undefined): boolean => tool === 'crossbow';

/** Does a held crossbow shoot in this world? (Hardcore only.) The HUD shows Aim / Fire for it only then. */
export const crossbowLive = (state: GameState, tool: string | null | undefined): boolean => isCrossbow(tool) && !gentle(state);

/**
 * K15: is this item offered in this world's weapon lists (hotbar, "to hotbar", loadout, set-hotbar)? A crossbow only
 * harms, so a gentle world (Family / Classic) never offers it; it stays in the bag untouched (never deleted).
 */
export const offeredHere = (state: GameState, id: string | null | undefined): boolean => shownInMode(state, id); // S-6df9835: every Hardcore-only item, not just the crossbow

/** Bolts carried; Infinity while ITEMS has no `bolt` item yet. */
export function boltsOf(state: GameState): number {
  if (!(BOLT in ITEMS)) return Infinity;
  let n = 0;
  for (const r of state.inventory) if ((r.id as string) === BOLT && r.uid === undefined) n += r.qty;
  return n;
}

function spendBolt(state: GameState): void {
  if (boltsOf(state) === Infinity) return;
  const r = state.inventory.find((x) => (x.id as string) === BOLT && x.uid === undefined && x.qty > 0);
  if (!r) return;
  r.qty -= 1;
  if (r.qty <= 0) state.inventory.splice(state.inventory.indexOf(r), 1);
}

export interface CrossbowShot {
  speed: number;
  /** Half-cone (degrees), movement included. */
  spread: number;
  /** Multiplier of HIT_AMOUNT.crossbow (the held crossbow's grade). */
  mul: number;
}

/**
 * `fire` with the crossbow, before the reload clock resets (create-game hook). null = no shot (a gentle world: toast;
 * no bolts: toast), nothing spent. Else spends a bolt, fx `crossbow:loose`.
 */
export function crossbowLoose(state: GameState, events: GameEvent[]): CrossbowShot | null {
  const p = state.player;
  if (gentle(state)) {
    events.push({ type: 'toast', key: 'toast.family_safe' });
    return null;
  }
  if (boltsOf(state) < 1) {
    events.push({ type: 'toast', key: 'toast.no_bolts' });
    return null;
  }
  spendBolt(state);
  const v = Math.hypot(p.velocity.x, p.velocity.z);
  events.push({ type: 'fx', name: 'crossbow:loose', x: p.position.x, y: p.position.y + 1.5, z: p.position.z, pid: state.activeId } as GameEvent);
  return { speed: CROSSBOW.v, spread: CROSSBOW.spread * moveSpread(state, v), mul: heldGradeMul(state, 'crossbow') };
}

/** One tick of a flying bolt (projectile with tool 'crossbow'): harms a mob or boss (Hardcore), scares an animal. */
export function crossbowBolt(state: GameState, pr: Projectile, env: CombatEnv, dt = 0): boolean {
  const amount = (HIT_AMOUNT.crossbow ?? 44) * (pr.pw ?? 1);
  return sweepHit(pr, dt, (x, y, z) => {
    if (!gentle(state) && rangedHit(state, x, y, z, 'crossbow', env, amount, SHOT_R, SHOT_H)) return true;
    for (const a of state.animals) {
      if (a.dead) continue;
      if (Math.hypot(a.x - x, a.z - z) < SHOT_R + 0.1 && Math.abs(a.y + 0.6 - y) < 1.6) {
        a.fear = Math.max(a.fear, STONE_FEAR_ARROW);
        return true;
      }
    }
    return false;
  });
}
