/** Region lookup by (x, z) from the authored polygons of data/world-map.json. */
import { insidePolygon, polygonEdgeDist } from './geom.ts';
import { WORLD_MAP, type MapRegion, type RegionId } from './map-data.ts';

export interface RegionHit {
  id: RegionId;
  biome: string;
  /** false = the point is in the natural buffer between polygons; the nearest polygon is used (map "regionFallback"). */
  inside: boolean;
  /** Logical map id for climate/quests: 'moontrail' or 'florida'. */
  mapId: string;
}

const REGIONS: readonly MapRegion[] = WORLD_MAP.regions;

export function regionAt(x: number, z: number): RegionHit {
  for (const r of REGIONS) {
    if (insidePolygon(x, z, r.polygon)) return { id: r.id, biome: r.biome, inside: true, mapId: r.mapId };
  }
  let best = REGIONS[0]!;
  let bd = Infinity;
  for (const r of REGIONS) {
    const d = polygonEdgeDist(x, z, r.polygon);
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return { id: best.id, biome: best.biome, inside: false, mapId: best.mapId };
}

/** G6 progression overlays (crossroads around the camp, heart around the Moon Glade), or null. */
export function overlayAt(x: number, z: number): string | null {
  for (const o of WORLD_MAP.progressionOverlays) {
    if (Math.hypot(x - o.centre[0], z - o.centre[1]) <= o.radius) return o.id;
  }
  return null;
}

export function regionList(): readonly MapRegion[] {
  return REGIONS;
}
