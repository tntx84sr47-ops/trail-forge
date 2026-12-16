/**
 * GFX-WINDTHROW: the ground rules (pure, no three.js): the forest floor's rules (woodfloor-env floorEnv: where a tree
 * may stand, the wood density, the region, the camp, the keep circles, the fields and the villages' worked ring left
 * open) plus the ground height, so a trunk can be checked along its whole length.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { floorEnv } from './woodfloor-env.ts';
import type { WindEnv } from './windthrow-model.ts';

export function windEnv(st: GameState): WindEnv | null {
  if (st.worldV !== 2) return null; // ==== WORLD ==== W122: the v1 floor env is not for this layer (v2 heights); off on v1 as before
  const f = floorEnv(st);
  if (!f) return null;
  const c = createHeightContext(st.seed, 'moontrail', 2);
  return { ...f, height: c.heightAt };
}
