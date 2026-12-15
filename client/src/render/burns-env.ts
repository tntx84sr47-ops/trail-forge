/**
 * GFX-BURNS: the ground rules (pure, no three.js): GFX-WINDTHROW's env (the forest floor's rules — where a tree may
 * stand, the wood density, the region, the camp, the keep circles, the fields and the villages' worked ring — plus the
 * ground height).
 */
import type { GameState } from '@shared/types.ts';
import { windEnv } from './windthrow-env.ts';
import type { BurnEnv } from './burns-model.ts';

export function burnEnv(st: GameState): BurnEnv | null {
  return windEnv(st);
}
