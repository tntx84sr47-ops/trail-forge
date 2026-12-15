/**
 * GFX-QUARRY Q3: the ground rules for the dry-stone walls (pure, no three.js): the Meadow village's crop fields exactly
 * as GFX-FIELDS lays them out (fields-model fieldLayout on the v2 world's height / roads / regions / water, the windmill
 * site), and where a wall may not stand (a road or water).
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { millSite } from './windmill-model.ts';
import { fieldLayout, MAP_ID, VILLAGE_ID, type Field, type FieldEnv } from './fields-model.ts';

export interface WallEnv {
  fields: Field[];
  village: { x: number; z: number } | null;
  blocked(x: number, z: number): boolean;
}

export function wallEnv(st: GameState): WallEnv | null {
  if (st.mapId !== MAP_ID || st.worldV !== 2) return null;
  const c = createHeightContext(st.seed, st.mapId, 2);
  const w = c.world2;
  if (!w) return null;
  const env: FieldEnv = {
    heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), regionAt: (x, z) => w.regionAt(x, z),
    water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry', villages: w.villages, poi: w.poi,
  };
  const v = w.villages.find((q) => q.id === VILLAGE_ID);
  return {
    fields: fieldLayout(env, st.seed, millSite(env)),
    village: v ? { x: v.x, z: v.z } : null,
    blocked: (x, z) => !!env.roadAt(x, z) || env.water(x, z),
  };
}
