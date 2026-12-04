/**
 * B1 stage 2b — the ONE place where combat learns world positions (spawn zones and boss arenas).
 *
 * v1 (now): zones = data/world-map.json `spawnZones`, arenas = data/arenas.json (a copy of world-map `bossArenas`).
 * v2 (WORLD lane): call `setSpawnProvider({ name: 'v2', zones, arenas })` once at start-up (shared code, so the
 * server and single player get the same positions). Nothing else in shared/combat reads positions from files.
 */
import type { GameState } from '../types.ts';
import worldMap from '../../data/world-map.json';
import arenasJson from '../../data/arenas.json';

export interface SpawnZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  region?: string;
}
export interface ArenaDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  region: string;
  chapter: number | null;
  driver: string | null;
}
export interface SpawnProvider {
  name: string;
  /** Wild spawn zones (mob table per zone id lives in data/mobs.json `zones`). */
  zones(state: GameState): readonly SpawnZone[];
  /** Boss arenas (walking in spawns the boss). */
  arenas(state: GameState): readonly ArenaDef[];
  /** Murk nests (burn them: `nest:burn`). */
  nests(state: GameState): readonly { id: string; x: number; z: number }[];
}

const V1_ZONES: SpawnZone[] = ((worldMap as unknown as { spawnZones?: SpawnZone[] }).spawnZones ?? []).map((z) => ({ id: z.id, x: z.x, z: z.z, radius: z.radius, region: z.region }));
const V1_ARENAS: ArenaDef[] = (arenasJson as unknown as { arenas: ArenaDef[] }).arenas;

/** v1 nests: four in the forest (chapter 4 asks for four), 40 m around the forest fauna zone. */
const FOREST = V1_ZONES.find((z) => z.id === 'forest_fauna') ?? { x: -260, z: -310 };
const V1_NESTS = [0, 1, 2, 3].map((i) => ({ id: `nest_forest_${i + 1}`, x: Math.round(FOREST.x + Math.sin(0.4 + (i * Math.PI) / 2) * 40), z: Math.round(FOREST.z + Math.cos(0.4 + (i * Math.PI) / 2) * 40) }));

export const V1_PROVIDER: SpawnProvider = {
  name: 'v1',
  // Florida and other maps have no zones yet: only the moontrail map uses the v1 table.
  zones: (state) => (state.mapId === 'florida' ? [] : V1_ZONES),
  arenas: () => V1_ARENAS,
  nests: (state) => (state.mapId === 'florida' ? [] : V1_NESTS),
};

let current: SpawnProvider = V1_PROVIDER;
export const spawnProvider = (): SpawnProvider => current;
export function setSpawnProvider(p: SpawnProvider | null): void {
  current = p ?? V1_PROVIDER;
}
