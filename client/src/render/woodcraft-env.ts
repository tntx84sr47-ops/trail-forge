/**
 * GFX-WOODCRAFT: the ground rules (pure, no three.js): GFX-WINDTHROW's env (the forest floor's rules — where a tree may
 * stand, which also keeps roads, rivers, the villages and their worked ring open — the wood density, the camp, the keep
 * circles, the ground height) plus the world's villages. W4: GFX-WILDSIGNS' env (the rivers, bridges, roads, keep circles,
 * the worked ground) plus the villages, for the washing places.
 */
import type { GameState } from '@shared/types.ts';
import { windEnv } from './windthrow-env.ts';
import { wildEnv } from './wildsigns-env.ts';
import type { WashEnv, WoodEnv } from './woodcraft-model.ts';

export function woodEnv(st: GameState): WoodEnv | null {
  const w = windEnv(st);
  if (!w) return null;
  return { ...w, villages: st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius })) };
}

export function washEnv(st: GameState): WashEnv | null {
  if (st.worldV !== 2) return null;
  const w = wildEnv(st);
  if (!w) return null;
  return { ...w, villages: st.villages.map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius })) };
}
