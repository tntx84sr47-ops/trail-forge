/**
 * GFX-STEPPE: the ground rules of the dry plain (pure, no three.js; render/steppe.ts and the tests use it): the
 * woodfloor env (where a tree may stand, the wood density, the region, the camp, every lane's keep circles, the villages'
 * worked ring left open) plus the v2 Moontrail ground height.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { floorEnv } from './woodfloor-env.ts';
import type { SteppeEnv } from './steppe-model.ts';

export function steppeEnv(st: GameState): SteppeEnv | null {
  if (st.worldV !== 2) return null; // ==== WORLD ==== W122: the v1 floor env is not for this layer (v2 heights); off on v1 as before
  const f = floorEnv(st);
  if (!f) return null;
  const c = createHeightContext(st.seed, 'moontrail', 2);
  return { ...f, height: c.heightAt };
}
