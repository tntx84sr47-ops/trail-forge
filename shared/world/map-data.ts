/** Typed view of data/world-map.json (T-25 design, T-36 implementation). Read-only. */
import raw from '../../data/world-map.json';

export type Name = { ru: string; en: string };
export type RegionId = 'lake' | 'forest' | 'meadow' | 'ridge' | 'lighthouse';
export type Surface =
  | 'packed_earth'
  | 'gravel'
  | 'stone'
  | 'stone_steps'
  | 'roots'
  | 'grass'
  | 'bridge'
  | 'bridge_or_ferry'
  | 'boardwalk'
  | 'karst'
  | 'sand';

export interface MapRegion {
  id: RegionId;
  name: Name;
  centre: [number, number];
  polygon: [number, number][];
  biome: string;
  elevation: [number, number];
  mapId: string;
}
export interface MapOverlay {
  id: string;
  centre: [number, number];
  radius: number;
  region: string;
}
export interface MapVillage {
  id: string;
  centre: [number, number];
  radius: number;
  region: RegionId;
  mapId: string;
}
export interface MapRiver {
  id: string;
  width: number;
  polyline: [number, number, number][];
  outlet: string;
}
export interface MapNode {
  id: string;
  x: number;
  z: number;
}
export interface MapEdge {
  a: string;
  b: string;
  surface: Surface;
  length: number;
  gate?: string;
}
export interface MapPoi {
  id: string;
  kind: string;
  x: number;
  z: number;
  radius?: number;
  region: string;
  chapter?: number;
  signal?: string;
  dungeon?: string;
  name?: Name;
  /** Position is computed by the story at runtime (computeStorySites), the JSON x, z is only a design hint. */
  dynamicAnchor?: string;
}
export interface MapDungeon {
  id: string;
  entrance: string;
  x: number;
  z: number;
  region: string;
  chapter: number;
}
export interface MapLantern {
  id: string;
  x: number;
  z: number;
  region: string;
  chapter: number;
  signal?: string;
  space?: string;
  dynamicAnchor?: string;
}
export interface MapArena {
  id: string;
  x: number;
  z: number;
  radius: number;
  region: string;
  chapter: number;
  space: string;
}
export interface MapZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  region: string;
}

export interface WorldMap {
  coordinateSystem: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; walkSpeed: number };
  camp: { x: number; z: number; radius: number };
  lake: { x: number; z: number; radius: number };
  regions: MapRegion[];
  progressionOverlays: MapOverlay[];
  villages: MapVillage[];
  rivers: MapRiver[];
  trailGraph: { nodes: MapNode[]; edges: MapEdge[] };
  poi: MapPoi[];
  dungeonEntrances: MapDungeon[];
  lanterns: MapLantern[];
  bossArenas: MapArena[];
  safeZones: MapZone[];
  spawnZones: MapZone[];
}

export const WORLD_MAP = raw as unknown as WorldMap;
