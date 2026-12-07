/**
 * T-33 integration, T33a — the region packs (data/regions/*.json, ChatGPT T-33, "review_candidate") in the v2 world.
 * This stage uses the packs' 36 optional discoveries ("finds"): small bilingual moments (take a photo among the ferns,
 * look at the lake from a rock, inspect an old gatepost), each claimable once per world for the whole family.
 *
 * Placement: the packs say "survey_before_activation", so every find is surveyed on the real v2 terrain. It stays
 * where the pack puts it if that spot is dry, gentle and off the road surface; otherwise it moves to the nearest such
 * spot within FINDS.surveyM (a road crosses boris_measure, for one). A find with no such spot is left out. Pure: from
 * the terrain model alone, cached per terrain, the same on every client; nothing is saved but the claim
 * (`find:<id>` in state.discovered, which is already saved and family-shared). v1 worlds and Florida have none.
 *
 * Claiming (host): stand at the find, tap its chip. Rewards are the pack's (a stone, a little wood or scrap) plus a
 * little XP; no combat anywhere, so Family and Classic are untouched. Market, building-kit and budget fields of the
 * packs stay advisory (ITEMS / art own those).
 */
import type { GameEvent, GameState } from '../types.ts';
import type { HeightContext } from '../terrain.ts';
import type { ItemId } from '../data.ts';
import { addItem } from '../inventory.ts';
import { gainXpP2 } from '../progression.ts';
import { regionArriveClaim } from './region-arrival.ts';
import { waterAt } from './water.ts';
import lake from '../../data/regions/lake.json';
import forest from '../../data/regions/forest.json';
import meadow from '../../data/regions/meadow.json';
import ridge from '../../data/regions/ridge.json';
import lighthouse from '../../data/regions/lighthouse.json';

export const FINDS = {
  /** Search radius when the pack's spot is wet, steep or on the road (m). */
  surveyM: 16,
  /** Ground rise allowed 2 m away in any direction. */
  maxRise: 1.0,
  /** Road weight above which a spot counts as on the road surface. */
  roadW: 0.2,
  /** Claim reach (m): the chip shows within this (the packs' 8 m radii are a design hint; 6 m keeps chips apart). */
  reach: 6,
  /** XP per find. */
  xp: 5,
} as const;

export type FindAction = 'photo' | 'observe' | 'inspect' | 'vignette' | 'rest';

export interface RegionFind {
  id: string;
  region: string;
  /** Surveyed position (may differ from the pack's x / z). */
  x: number;
  z: number;
  /** How far the survey moved it from the pack's spot (m). */
  moved: number;
  ru: string;
  en: string;
  action: FindAction;
  reward: { id: string; qty: number }[];
}

interface PackDiscovery {
  id: string;
  x: number;
  z: number;
  radius: number;
  ru: string;
  en: string;
  action: string;
  claimPolicy: string;
  reward: { id: string; qty: number }[];
}

export interface RegionPack {
  id: string;
  village: string;
  discoveries: PackDiscovery[];
  resourceWeights: { id: string; weight: number }[];
  faunaWeights: { day: { id: string; weight: number; habitat: string }[]; night: { id: string; weight: number; habitat: string }[] };
}

/** The five region packs, as shipped. */
export const REGION_PACKS: readonly RegionPack[] = [lake, forest, meadow, ridge, lighthouse] as unknown as RegionPack[];

export type RegionFindCommand = { type: 'regionFind' };

export const findKey = (id: string): string => `find:${id}`;

const ACTIONS = new Set<string>(['photo', 'observe', 'inspect', 'vignette', 'rest']);
const cache = new WeakMap<object, RegionFind[]>();

function goodSpot(c: HeightContext, x: number, z: number): boolean {
  if (waterAt(c, x, z, 1.3).kind !== 'dry') return false;
  const h = c.heightAt(x, z);
  for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) if (Math.abs(c.heightAt(x + dx, z + dz) - h) > FINDS.maxRise) return false;
  return (c.world2?.roadAt(x, z)?.w ?? 0) < FINDS.roadW;
}

/** The surveyed finds of a v2 terrain (the game uses them only in v2 Moontrail worlds: see `findsOn`). */
export function regionFinds(c: HeightContext): RegionFind[] {
  const hit = cache.get(c);
  if (hit) return hit;
  const out: RegionFind[] = [];
  if (c.world2) {
    for (const pack of REGION_PACKS) {
      for (const d of pack.discoveries) {
        if (d.claimPolicy !== 'once_per_world' || !ACTIONS.has(d.action)) continue;
        let at: { x: number; z: number } | null = goodSpot(c, d.x, d.z) ? { x: d.x, z: d.z } : null;
        // rings outward, 12 directions each: the nearest good spot wins (deterministic order)
        for (let r = 2; !at && r <= FINDS.surveyM; r += 2) {
          for (let k = 0; k < 12 && !at; k++) {
            const a = (k / 12) * Math.PI * 2;
            const x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r;
            if (goodSpot(c, x, z)) at = { x, z };
          }
        }
        if (!at) continue;
        out.push({
          id: d.id,
          region: pack.id,
          x: at.x,
          z: at.z,
          moved: Math.hypot(at.x - d.x, at.z - d.z),
          ru: d.ru,
          en: d.en,
          action: d.action as FindAction,
          reward: d.reward,
        });
      }
    }
  }
  cache.set(c, out);
  return out;
}

/** The packs describe Moontrail: v2 Moontrail worlds have finds, v1 and Florida none. */
export function findsOn(state: GameState): boolean {
  return state.worldV === 2 && state.mapId !== 'florida';
}

/** The unclaimed find you stand at (null = none). */
export function findAt(state: GameState, c: HeightContext, x: number, z: number): RegionFind | null {
  if (!findsOn(state)) return null;
  const known = state.discovered ?? [];
  let best: RegionFind | null = null;
  let bd: number = FINDS.reach;
  for (const f of regionFinds(c)) {
    const d = Math.hypot(f.x - x, f.z - z);
    if (d <= bd && !known.includes(findKey(f.id))) {
      bd = d;
      best = f;
    }
  }
  return best;
}

/** How many finds this world has and how many the family has claimed. */
export function findCount(state: GameState, c: HeightContext): { found: number; total: number } {
  const all = findsOn(state) ? regionFinds(c) : [];
  const known = new Set(state.discovered ?? []);
  return { found: all.filter((f) => known.has(findKey(f.id))).length, total: all.length };
}

/** T33e map screen: per region, how many finds it has and how many the family has claimed (empty = no finds here). */
export function findsByRegion(state: GameState, c: HeightContext): Record<string, { found: number; total: number }> {
  const out: Record<string, { found: number; total: number }> = {};
  if (!findsOn(state)) return out;
  const known = new Set(state.discovered ?? []);
  for (const f of regionFinds(c)) {
    const r = (out[f.region] ??= { found: 0, total: 0 });
    r.total++;
    if (known.has(findKey(f.id))) r.found++;
  }
  return out;
}

/** T33e map screen: the finds the family has claimed (the map marks only these; unclaimed ones stay a surprise). */
export function findsClaimed(state: GameState, c: HeightContext): RegionFind[] {
  if (!findsOn(state)) return [];
  const known = new Set(state.discovered ?? []);
  return regionFinds(c).filter((f) => known.has(findKey(f.id)));
}

/** Claim the find you stand at: once per world, for everyone in it. */
export function regionFindClaim(state: GameState, events: GameEvent[], c: HeightContext): boolean {
  const p = state.player.position;
  const f = state.player.mounted ? null : findAt(state, c, p.x, p.z);
  if (!f) return regionArriveClaim(state, events); // T33f: no find at hand = arriving in the region you stand in
  (state.discovered ??= ['camp']).push(findKey(f.id));
  for (const r of f.reward) addItem(state.inventory, r.id as ItemId, r.qty);
  gainXpP2(state, FINDS.xp, events);
  const { found, total } = findCount(state, c);
  events.push({ type: 'toast', key: `toast.find_${f.action}`, args: { ru: f.ru, en: f.en, n: found, of: total } });
  return true;
}
