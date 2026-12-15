/**
 * GFX-SPRINGS: the ground rules (pure, no three.js): GFX-MARSH's env (the rivers and the lake, the ground height, where
 * a tree may stand, the worked ground, roads, the camp and every keep circle) plus the wood density.
 */
import type { GameState } from '@shared/types.ts';
import { densityAt } from '@shared/world/region-trees.ts';
import { marshEnv } from './marsh-env.ts';
import type { SpringEnv } from './springs-model.ts';

export function springEnv(st: GameState): SpringEnv | null {
  const m = marshEnv(st);
  if (!m) return null;
  return { ...m, density: (x, z) => densityAt(st.seed, x, z) };
}
