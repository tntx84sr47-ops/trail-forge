/**
 * COMBAT CQ2b — grounded wild spawns for the REAL-1 slice (docs/combat/CQ2B-GROUNDED.md). Pure + deterministic.
 *
 * Owner decision (coord/QA.md, REAL-1): "ground wildlife and nonmagical threats; postpone new fantasy content; inventory
 * legacy fantasy content and propose reversible migration with Lead. Do not remove current boss content."
 *
 * This module only CLASSIFIES and SWAPS; it adds no creature and removes none. With `state.combat.grounded` on, the
 * three WILD spawn sources (night spawner, Murk nests, zone tables) put a grounded creature where a Murk one would
 * appear; quests, dungeons, bosses and story spawns are untouched. The flag is off by default (no world changes), it
 * is saved with the world and switching it off restores the old spawns at the next spawn timer — that is the
 * "reversible" part. Who turns it on (a REAL-1 preview world, a world option) is the Lead's call.
 */
import type { GameState } from '../types.ts';
import { ensureCombat } from './mobs.ts';

/** Every wild creature def, classified: grounded = a real animal or a person; fantasy = Murk (magic) creature. */
export const MOB_CLASS: Readonly<Record<string, 'grounded' | 'fantasy'>> = {
  mist_wisp: 'fantasy',
  shadow_leaper: 'fantasy',
  light_eater: 'fantasy',
  murk_slug: 'fantasy',
  murk_guardian: 'fantasy',
  murk_swarm: 'fantasy',
  touched_wolf: 'grounded',
  touched_boar: 'grounded',
  touched_raven: 'grounded',
  touched_raccoon: 'grounded',
  touched_pike: 'grounded',
  touched_gator: 'grounded',
  touched_eel: 'grounded',
  cave_bat: 'grounded',
  ore_beetle: 'grounded',
  murk_mole: 'grounded', // a real mole that digs under wooden floors; only the id carries the Murk name
  harvestman_spider: 'grounded',
  artel_scout: 'grounded',
  artel_thug: 'grounded',
  artel_archer: 'grounded',
  artel_arsonist: 'grounded',
  artel_drover: 'grounded',
};

/**
 * What a grounded world spawns instead of a Murk creature (null = nothing). Chosen to keep the role of the encounter
 * and to stay gentle for the night:
 * - mist_wisp (most of the night spawns, circles and tires you) → raccoon: the common night visitor, a nuisance;
 * - shadow_leaper (leaps from the dark) → wolf: the real night predator that waits for the dark;
 * - murk_swarm (blocks the view) → bat: a small, quick night flyer;
 * - murk_slug (slow, lake shore at night) → raccoon: shore forager;
 * - light_eater (goes for camp lights) → raccoon: goes for the camp food;
 * - murk_guardian (a field boss as a mob) → nothing in the wild.
 */
export const GROUNDED_SWAP: Readonly<Record<string, string | null>> = {
  mist_wisp: 'touched_raccoon',
  shadow_leaper: 'touched_wolf',
  murk_swarm: 'cave_bat',
  murk_slug: 'touched_raccoon',
  light_eater: 'touched_raccoon',
  murk_guardian: null,
};

type WithGrounded = ReturnType<typeof ensureCombat> & { grounded?: boolean };

/** Is this world on grounded wild spawns? (old saves: no) */
export const isGrounded = (state: GameState): boolean => !!(state.combat as WithGrounded | undefined)?.grounded;

/** Switch grounded wild spawns on or off (reversible; saved with the world). */
export function setGrounded(state: GameState, on: boolean): void {
  const c = ensureCombat(state) as WithGrounded;
  if (on) c.grounded = true;
  else delete c.grounded;
}

/** The id a wild spawn source should use for `id` in this world (null = spawn nothing). */
export function wildSpawnId(state: GameState, id: string): string | null {
  if (!isGrounded(state) || MOB_CLASS[id] !== 'fantasy') return id;
  return GROUNDED_SWAP[id] ?? null;
}
