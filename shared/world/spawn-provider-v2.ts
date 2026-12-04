/**
 * T-36 A3 — the world v2 spawn provider for COMBAT's hook (shared/combat/spawn-provider.ts).
 *
 * One provider for every room: it delegates by `state.worldV`, so v1 worlds keep V1_PROVIDER exactly and a server
 * running v1 and v2 rooms side by side stays correct. In v2 the authored positions (spawn zones, arenas, nests) are
 * the same as the map's, only nudged to the nearest dry ground off the trails when a seed's water level or a road
 * would cover them. Deterministic (no RNG), memoised per seed.
 */
import type { GameState } from '../types.ts';
import { V1_PROVIDER, type ArenaDef, type SpawnProvider, type SpawnZone } from '../combat/spawn-provider.ts';
import { createHeightContext, type HeightContext } from '../terrain.ts';

interface V2Sets {
  zones: SpawnZone[];
  arenas: ArenaDef[];
  nests: { id: string; x: number; z: number }[];
}

const cache = new Map<string, V2Sets>();

/** Dry, off-road ground for an anchor: the point itself, else the nearest one on a spiral (2 m steps, up to 60 m). */
export function dryAnchor(c: HeightContext, x: number, z: number): { x: number; z: number } {
  const w = c.world2;
  const ok = (px: number, pz: number) => {
    if (c.heightAt(px, pz) < c.waterLevel + 0.6) return false;
    if (!w) return true;
    const rv = w.riverAt(px, pz);
    if (rv && rv.depth > 0) return false;
    const rd = w.roadAt(px, pz);
    return !(rd && rd.d < rd.road.halfWidth + 1);
  };
  if (ok(x, z)) return { x, z };
  for (let r = 2; r <= 60; r += 2) {
    const steps = Math.max(8, Math.round((r * Math.PI) / 2));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const px = Math.round(x + Math.cos(a) * r);
      const pz = Math.round(z + Math.sin(a) * r);
      if (ok(px, pz)) return { x: px, z: pz };
    }
  }
  return { x, z };
}

function setsFor(state: GameState): V2Sets {
  const key = `${state.seed}|${state.mapId}`;
  let s = cache.get(key);
  if (!s) {
    const c = createHeightContext(state.seed, state.mapId, 2);
    const v1 = { ...state, worldV: 1 } as GameState;
    s = {
      zones: V1_PROVIDER.zones(v1).map((z) => ({ ...z, ...dryAnchor(c, z.x, z.z) })),
      // underground/indoor arenas ('space' other than surface) keep their entrance position as authored
      arenas: V1_PROVIDER.arenas(v1).map((a) => ((a as { space?: string }).space && (a as { space?: string }).space !== 'surface' ? a : { ...a, ...dryAnchor(c, a.x, a.z) })),
      nests: V1_PROVIDER.nests(v1).map((n) => ({ ...n, ...dryAnchor(c, n.x, n.z) })),
    };
    if (cache.size > 16) cache.clear();
    cache.set(key, s);
  }
  return s;
}

export const WORLD2_SPAWN_PROVIDER: SpawnProvider = {
  name: 'v2',
  zones: (state) => (state.worldV === 2 ? setsFor(state).zones : V1_PROVIDER.zones(state)),
  arenas: (state) => (state.worldV === 2 ? setsFor(state).arenas : V1_PROVIDER.arenas(state)),
  nests: (state) => (state.worldV === 2 ? setsFor(state).nests : V1_PROVIDER.nests(state)),
};
