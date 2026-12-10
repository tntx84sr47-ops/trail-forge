/**
 * LEAD D-2 (owner idea 18) — WHERE the speaker of a subtitle line is standing in the world, so the line is said BY someone in
 * the world (a speech marker over their head) instead of by a window. Pure.
 *  - hero → the player; jacqueline → her companion spot; adam → next to the player (the little one rides along);
 *  - marta / iva → their story sites; every other named speaker → the closest adult villager within SPEAK_RANGE of the player
 *    (a quest NPC is always standing at its village), else null (the subtitle alone is enough).
 */
import type { GameState } from './types.ts';

export const SPEAK_RANGE = 30;
export interface SpeakerSpot {
  x: number;
  z: number;
  /** Metres above the ground where the marker floats. */
  up: number;
  kind: 'hero' | 'companion' | 'story' | 'villager';
  /** The villager who speaks (kind 'villager'): the client turns them to the hero and plays the talk gesture. */
  npcId?: string;
}

/** `prefer`: the villager who already walked up for this line stays its speaker (the closest one changes as they move; STORY-SUBS L2). */
export function speakerSpot(state: GameState, who: string, prefer?: string): SpeakerSpot | null {
  const p = state.player.position;
  if (who === 'hero') return { x: p.x, z: p.z, up: 2.1, kind: 'hero' };
  if (who === 'adam') return { x: p.x + 0.6, z: p.z, up: 1.6, kind: 'companion' };
  if (who === 'jacqueline') {
    const j = state.companions?.jacqueline;
    if (!j || j.present === false || !Number.isFinite(j.x) || !Number.isFinite(j.z)) return null;
    return { x: j.x, z: j.z, up: 1.9, kind: 'companion' };
  }
  const s = state.story?.sites as unknown as Record<string, { x: number; z: number } | undefined> | undefined;
  if ((who === 'marta' || who === 'iva') && s?.[who]) return { x: s[who]!.x, z: s[who]!.z, up: 2.1, kind: 'story' };
  let best: SpeakerSpot | null = null;
  let bd = SPEAK_RANGE;
  for (const n of state.npcs ?? []) {
    if (n.role === 'child' || n.role === 'elder' || n.hostile) continue;
    const d = Math.hypot(n.x - p.x, n.z - p.z);
    if (prefer && n.id === prefer && d < SPEAK_RANGE * 2) return { x: n.x, z: n.z, up: 2.1, kind: 'villager', npcId: n.id };
    if (d < bd) {
      bd = d;
      best = { x: n.x, z: n.z, up: 2.1, kind: 'villager', npcId: n.id };
    }
  }
  return best;
}
