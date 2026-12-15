/**
 * GFX-MARSH: the ground rules (pure, no three.js): GFX-WILDSIGNS' env (the rivers and the lake with its shoreline,
 * the ground height, where a tree may stand, the worked ground, roads, the camp and every keep circle).
 */
import type { GameState } from '@shared/types.ts';
import { wildEnv } from './wildsigns-env.ts';
import type { MarshEnv } from './marsh-model.ts';

export function marshEnv(st: GameState): MarshEnv | null {
  const w = wildEnv(st);
  if (!w) return null;
  return { rivers: w.rivers, lake: w.lake, height: w.height, ok: w.ok, blocked: w.blocked ?? (() => false), road: w.road, keep: w.keep, camp: w.camp ?? { x: 0, z: 0 } };
}
