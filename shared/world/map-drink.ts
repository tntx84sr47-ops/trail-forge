/**
 * WORLD W79 (S-738752d): when a child is thirsty, the kid map's water button becomes «💧 Drink» and walks to the
 * nearest roadside spring (WQ4 A2, roadside.ts: 💧 Drink = thirst +60). Pure: the client asks with the sights it has.
 */
import type { RoadsideSight } from './roadside.ts';
import { mapWalkAllowed } from './map-walk.ts';

export const MAP_DRINK = {
  /** Thirst (0..100) below which the button offers a drink; stamina starts to drain below 20 (create-game). */
  thirstBelow: 35,
  /** Already at a spring: no button (the roadside «💧 Drink» action is right there). */
  near: 4,
} as const;

/** The spring the «💧 Drink» button walks to, or null (not a child, not thirsty, no spring, already at one). */
export function drinkTarget(
  st: { childMode?: boolean; worldV?: number; vitals?: { thirst: number } },
  from: { x: number; z: number },
  sights: readonly Pick<RoadsideSight, 'id' | 'x' | 'z' | 'kind'>[],
): { id: string; x: number; z: number } | null {
  if (!st.childMode || !st.vitals || st.vitals.thirst >= MAP_DRINK.thirstBelow) return null;
  let best: { id: string; x: number; z: number } | null = null;
  let bd = Infinity;
  for (const s of sights) {
    if (s.kind !== 'spring') continue;
    const d = Math.hypot(s.x - from.x, s.z - from.z);
    if (d < MAP_DRINK.near) return null; // standing at one
    if (d < bd && mapWalkAllowed(st, from, s)) {
      bd = d;
      best = { id: s.id, x: s.x, z: s.z };
    }
  }
  return best;
}
