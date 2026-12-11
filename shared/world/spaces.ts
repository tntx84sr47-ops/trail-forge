/**
 * T-36 W8 — dungeon and arena spaces of world v2. Contract: docs/world/SPACES.md.
 *
 * A dungeon space is a strip of surface ground: the boss room at the boss arena, a 70 m corridor and the door at its
 * far end (COMBAT's local frame, shared/combat/space-provider.ts). In v2 the corridor direction is chosen so the whole
 * strip stands on dry, gentle ground and the door lies near a trail. Arena spaces are the arena circles with named
 * slots. Deterministic (no game RNG, no clocks), memoised per seed and map. v1 keeps V1_SPACES exactly.
 */
import type { GameState, MapId } from '../types.ts';
import { V1_SPACES, toWorld, type DungeonSpace, type SpaceProvider } from '../combat/space-provider.ts';
import { DOOR_AT, DOOR_R } from '../combat/dungeons.ts';
import { createHeightContext, hash, type HeightContext } from '../terrain.ts';
import { INDOOR_ROOM_R, WORLD2_SPAWN_PROVIDER } from './spawn-provider-v2.ts';
import { WORLD_MAP } from './map-data.ts';

export type SlotKind = 'door' | 'boss' | 'spawn' | 'puzzle' | 'lantern' | 'exit';
export interface SpaceSlot {
  name: string;
  kind: SlotKind;
  along: number;
  side: number;
  x: number;
  z: number;
}
export interface Circle {
  x: number;
  z: number;
  r: number;
}
export interface WorldSpace extends DungeonSpace {
  kind: 'dungeon';
  /** Interior layout seed (art / puzzle layout only; gameplay must not branch on it). */
  seed: number;
  length: number;
  door: Circle;
  footprint: Circle[];
  slots: SpaceSlot[];
}
export interface ArenaSpace {
  kind: 'arena';
  id: string;
  space: string;
  x: number;
  z: number;
  r: number;
  footprint: Circle[];
  slots: SpaceSlot[];
}
export interface World2Spaces {
  dungeons: WorldSpace[];
  arenas: ArenaSpace[];
}

export const BOSS_ROOM_R = INDOOR_ROOM_R;
export const CORRIDOR_R = 7;
const DIRS = 32;
const DRY_MARGIN = 0.6;

const strHash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const spaceSeed = (seed: number, id: string): number => Math.floor(hash((seed % 100003) * 31 + (strHash(id) % 1000003)) * 2 ** 31);

/** Ground a space may stand on: dry, not in a river, not inside a village circle. */
export function spaceGroundOk(c: HeightContext, x: number, z: number, ground = c.heightAt(x, z)): boolean {
  if (ground < c.waterLevel + DRY_MARGIN) return false;
  const rv = c.world2?.riverAt(x, z);
  if (rv && rv.depth > 0) return false;
  for (const v of WORLD_MAP.villages) if (Math.hypot(x - v.centre[0], z - v.centre[1]) < v.radius) return false;
  return true;
}

/** Score of a corridor direction: dry share first, then the gentlest slope, then a door near a trail. */
function corridorScore(c: HeightContext, x: number, z: number, fx: number, fz: number, nodes: { x: number; z: number }[], coarse = false): number {
  let ok = 0;
  let n = 0;
  let slope = 0;
  let prev = c.heightAt(x, z);
  const step = coarse ? 10 : 5;
  for (let a = 0; a <= DOOR_AT; a += step) {
    // The central sample serves both the dry-ground check and the slope calculation.
    const h = a === 0 ? prev : c.heightAt(x + fx * a, z + fz * a);
    for (const s of coarse ? [0] : [-3, 0, 3]) {
      n++;
      if (spaceGroundOk(c, x + fx * a + fz * s, z + fz * a - fx * s, s === 0 ? h : undefined)) ok++;
    }
    if (a > 0) {
      slope = Math.max(slope, Math.abs(h - prev) / step);
      prev = h;
    }
  }
  const dx = x + fx * DOOR_AT;
  const dz = z + fz * DOOR_AT;
  let trail = Infinity;
  for (const p of nodes) trail = Math.min(trail, Math.hypot(p.x - dx, p.z - dz));
  return (ok / n) * 100 - Math.min(slope, 3) * 15 - Math.min(trail, 400) * 0.03;
}

function dungeonSlots(d: DungeonSpace, length: number): SpaceSlot[] {
  const at = (name: string, kind: SlotKind, along: number, side = 0): SpaceSlot => ({ name, kind, along, side, ...toWorld(d, along, side) });
  const out: SpaceSlot[] = [at('door', 'door', length), at('exit', 'exit', length), at('boss', 'boss', 0)];
  [62, 54, 46, 38].forEach((a, i) => out.push(at(`spawn_${i + 1}`, 'spawn', a, i % 2 ? -2 : 2)));
  [-4, -1.5, 1.5, 4].forEach((s, i) => out.push(at(`puzzle_${i + 1}`, 'puzzle', 54, s)));
  for (const l of WORLD_MAP.lanterns as { id: string; space?: string; local?: [number, number] }[]) {
    if (l.space !== d.id || !l.local) continue;
    out.push(at(`lantern:${l.id}`, 'lantern', l.local[1], l.local[0]));
  }
  return out;
}

function arenaSlots(a: { x: number; z: number; r: number }): SpaceSlot[] {
  const out: SpaceSlot[] = [{ name: 'boss', kind: 'boss', along: 0, side: 0, x: a.x, z: a.z }];
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    out.push({ name: `spawn_${i + 1}`, kind: 'spawn', along: 0, side: 0, x: a.x + Math.cos(t) * a.r * 0.7, z: a.z + Math.sin(t) * a.r * 0.7 });
  }
  const l = Math.hypot(WORLD_MAP.camp.x - a.x, WORLD_MAP.camp.z - a.z) || 1;
  out.push({ name: 'exit', kind: 'exit', along: 0, side: 0, x: a.x + ((WORLD_MAP.camp.x - a.x) / l) * a.r, z: a.z + ((WORLD_MAP.camp.z - a.z) / l) * a.r });
  return out;
}

const cache = new Map<string, World2Spaces>();

/** All v2 spaces of a world (memoised per seed and map). */
export function world2Spaces(seed: number, mapId: MapId): World2Spaces {
  const key = `${seed}|${mapId}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const out = buildWorld2Spaces(seed, mapId);
  if (cache.size > 8) cache.clear();
  cache.set(key, out);
  return out;
}

/** Uncached build (tests compare two builds for determinism). */
export function buildWorld2Spaces(seed: number, mapId: MapId): World2Spaces {
  const c = createHeightContext(seed, mapId, 2);
  const fake = { seed, mapId, worldV: 2 } as GameState;
  const arenas = WORLD2_SPAWN_PROVIDER.arenas(fake);
  const nodes = WORLD_MAP.trailGraph.nodes;
  const dungeons: WorldSpace[] = V1_SPACES.dungeons({ ...fake, worldV: 1 } as GameState).map((base) => {
    const a = base.boss ? arenas.find((x) => x.id === base.boss) : undefined;
    const x = a?.x ?? base.x;
    const z = a?.z ?? base.z;
    // coarse pass on every other direction, then the full score around the three best (deterministic, ~4x cheaper)
    const dirScore = (i: number, coarse: boolean) => {
      const t = (i / DIRS) * Math.PI * 2;
      return corridorScore(c, x, z, Math.cos(t), Math.sin(t), nodes, coarse);
    };
    const coarse = Array.from({ length: DIRS / 2 }, (_, k) => ({ i: k * 2, s: dirScore(k * 2, true) })).sort((p, q) => q.s - p.s || p.i - q.i);
    const cand = [...new Set(coarse.slice(0, 3).flatMap(({ i }) => [i - 1, i, i + 1].map((j) => (j + DIRS) % DIRS)))].sort((p, q) => p - q);
    let best = cand[0]!;
    let bestScore = -Infinity;
    for (const i of cand) {
      const s = dirScore(i, false);
      if (s > bestScore + 1e-9) {
        bestScore = s;
        best = i;
      }
    }
    const t = (best / DIRS) * Math.PI * 2;
    const d: DungeonSpace = { ...base, x, z, fx: Math.cos(t), fz: Math.sin(t) };
    const footprint: Circle[] = [{ x, z, r: BOSS_ROOM_R }];
    for (let al = 10; al <= DOOR_AT; al += 10) footprint.push({ ...toWorld(d, al), r: CORRIDOR_R });
    return { ...d, kind: 'dungeon', seed: spaceSeed(seed, base.id), length: DOOR_AT, door: { ...toWorld(d, DOOR_AT), r: DOOR_R }, footprint, slots: dungeonSlots(d, DOOR_AT) };
  });
  const arenaSpaces: ArenaSpace[] = arenas.map((a) => {
    const r = (a as { radius?: number }).radius ?? 32;
    const space = (a as { space?: string }).space ?? 'surface';
    return { kind: 'arena', id: a.id, space, x: a.x, z: a.z, r, footprint: [{ x: a.x, z: a.z, r }], slots: arenaSlots({ x: a.x, z: a.z, r }) };
  });
  return { dungeons, arenas: arenaSpaces };
}

export function spaceSlot(s: WorldSpace | ArenaSpace, name: string): SpaceSlot | undefined {
  return s.slots.find((x) => x.name === name);
}

/** COMBAT's space hook: v2 worlds get the v2 spaces, v1 worlds keep V1_SPACES exactly. */
export const WORLD2_SPACES: SpaceProvider = {
  name: 'world2',
  dungeons: (state) => (state.worldV === 2 ? world2Spaces(state.seed, state.mapId).dungeons : V1_SPACES.dungeons(state)),
};
