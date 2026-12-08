/**
 * SQ1 (S-3fd4737, owner batch 2 Q1, LEAD-approved 2026-12-08) — the child is the grown-up's squire in a Family boss
 * fight: "stand behind the parent, like an armourer of old times". This module only says WHERE: while a boss is up in a
 * gentle world and a child member and a grown-up are both at its arena, the child's squire spot is SQUIRE_BACK m behind
 * the nearest grown-up, on the side away from the boss. Nothing pulls the child there and nothing happens if she never
 * goes (LEAD (c): no timer, no "you failed" line); the client draws a soft ring and says one line. The child is already
 * never targeted in Family / Classic (companions.ts targetable), so the spot is a role, not extra protection.
 * Hand-over (SQ2) and the chip (SQ3) build on squireOf().
 * Pure: recomputed from the state each call (host and guests agree; nothing saved).
 */
import type { GameState } from '../types.ts';
import { BOSS_DEFS } from './bosses.ts';
import { isChildMember } from './companions.ts';
import { playersOf } from './mobs.ts';
import { gentle } from './rules.ts';

/** Metres behind the grown-up (away from the boss). */
export const SQUIRE_BACK = 2.5;
/** Within this many metres of the spot the child counts as "at the spot". */
export const SQUIRE_SPOT_R = 1.5;
/** Extra metres around a boss's arena that still count as being at the fight. */
export const SQUIRE_ARENA_PAD = 5;

export interface SquireSpot {
  child: string;
  adult: string;
  boss: string;
  x: number;
  z: number;
}

/** Every child's squire spot right now (empty outside a gentle boss fight). */
export function squireSpots(state: GameState): SquireSpot[] {
  if (!gentle(state)) return [];
  const bosses = (state.combat?.bosses ?? []).filter((b) => b.mode !== 'calmed' && b.mode !== 'defeated');
  if (!bosses.length) return [];
  const members = playersOf(state);
  const out: SquireSpot[] = [];
  for (const kid of members) {
    if (!isChildMember(state, kid.id)) continue;
    let best: SquireSpot | null = null;
    let bestD = Infinity;
    for (const b of bosses) {
      const reach = (BOSS_DEFS[b.id]?.arena ?? 20) + SQUIRE_ARENA_PAD;
      if (Math.hypot(kid.pos.x - b.home.x, kid.pos.z - b.home.z) > reach) continue;
      for (const ad of members) {
        if (ad.id === kid.id || isChildMember(state, ad.id)) continue;
        if (Math.hypot(ad.pos.x - b.home.x, ad.pos.z - b.home.z) > reach) continue;
        const d = Math.hypot(ad.pos.x - kid.pos.x, ad.pos.z - kid.pos.z);
        if (d >= bestD) continue;
        let dx = ad.pos.x - b.x;
        let dz = ad.pos.z - b.z;
        let l = Math.hypot(dx, dz);
        if (l < 0.01) {
          // standing on the boss: fall back to "behind, toward the child"
          dx = kid.pos.x - ad.pos.x;
          dz = kid.pos.z - ad.pos.z;
          l = Math.hypot(dx, dz) || 1;
        }
        bestD = d;
        best = { child: kid.id, adult: ad.id, boss: b.uid, x: ad.pos.x + (dx / l) * SQUIRE_BACK, z: ad.pos.z + (dz / l) * SQUIRE_BACK };
      }
    }
    if (best) out.push(best);
  }
  return out;
}

/** This member's squire spot, or null (not a child, no gentle boss fight, no grown-up at it). */
export function squireOf(state: GameState, pid: string): SquireSpot | null {
  return squireSpots(state).find((s) => s.child === pid) ?? null;
}

/** Is the child standing at her squire spot? */
export function atSquireSpot(state: GameState, pid: string, spot: SquireSpot | null = squireOf(state, pid)): boolean {
  if (!spot) return false;
  const p = playersOf(state).find((m) => m.id === pid);
  return !!p && Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z) <= SQUIRE_SPOT_R;
}
