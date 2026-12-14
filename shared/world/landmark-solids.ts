/**
 * WORLD W98 LIGHTHOUSE-SOLID (S-57fb35b) — landmarks the player cannot walk through, like the finished village buildings
 * of LEAD player-solids.ts: today the Warm Coast lighthouse tower (LIVEOPS GFX-LIGHTHOUSE draws it on Florida worlds,
 * v1 and v2, next to the `lantern:surf` story lantern). Pure; one list per world (seed, map, version), cached.
 *
 * The tower site is the same rule as client/src/render/lighthouse-model.ts towerSite (LIVEOPS file, not edited here):
 * OFFSET_M from the lantern toward the lowest ground of 8 directions sampled 30 m out. The game sim cannot import the
 * client, so the rule is repeated here and tests/world-w98-lighthouse-solid.test.ts pins both to the same site.
 */
import type { GameState } from '../types.ts';
import { questSites, questSitesV2 } from '../quest-sites.ts';
import { PLAYER_BODY_R } from './player-solids.ts';

/** Same as lighthouse-model.ts (pinned by the parity test). */
export const LIGHTHOUSE = { mapId: 'florida', signal: 'lantern:surf', offsetM: 13, probeM: 30 } as const;
/** Footprint radius of the drawn tower (its plinth is ~3.4 m; the shaft 3.2 m at the foot). */
export const TOWER_SOLID_R = 3.2;

export interface Solid { x: number; z: number; r: number }

/** The tower centre next to the lantern (x, z): toward the lowest ground of 8 directions 30 m out. */
export function lighthouseAt(lantern: { x: number; z: number }, heightAt: (x: number, z: number) => number): { x: number; z: number } {
  let best = 0;
  let bestH = Infinity;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const h = heightAt(lantern.x + Math.sin(a) * LIGHTHOUSE.probeM, lantern.z + Math.cos(a) * LIGHTHOUSE.probeM);
    if (h < bestH - 1e-9) {
      bestH = h;
      best = a;
    }
  }
  return { x: lantern.x + Math.sin(best) * LIGHTHOUSE.offsetM, z: lantern.z + Math.cos(best) * LIGHTHOUSE.offsetM };
}

const cache = new Map<string, readonly Solid[]>();

/** Every landmark solid of this world (empty on maps without one). */
export function landmarkSolids(state: Pick<GameState, 'seed' | 'mapId' | 'worldV'>, heightAt: (x: number, z: number) => number): readonly Solid[] {
  const v = state.worldV === 2 ? 2 : 1;
  const key = `${state.seed}|${state.mapId}|${v}`;
  let out = cache.get(key);
  if (out) return out;
  out = [];
  if (state.mapId === LIGHTHOUSE.mapId) {
    const sites = v === 2 ? questSitesV2(state.seed, state.mapId) : questSites(1);
    const lantern = sites.find((s) => s.signal === LIGHTHOUSE.signal);
    if (lantern) out = [{ ...lighthouseAt(lantern, heightAt), r: TOWER_SOLID_R }];
  }
  if (cache.size > 32) cache.clear();
  cache.set(key, out);
  return out;
}

/** Push (pos) out of every landmark solid it is inside (+ the player's body radius), sliding along it. True if moved. */
export function pushOutOfLandmarks(pos: { x: number; z: number }, solids: readonly Solid[]): boolean {
  let moved = false;
  for (const c of solids) {
    const rr = c.r + PLAYER_BODY_R;
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= rr * rr) continue;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 1;
    const nz = d > 1e-6 ? dz / d : 0;
    pos.x = c.x + nx * rr;
    pos.z = c.z + nz * rr;
    moved = true;
  }
  return moved;
}
