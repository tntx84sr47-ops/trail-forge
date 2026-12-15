/**
 * GFX-PLACES — pure placement rules (no three.js): the optional discoveries of data/world-map.json (kind «discovery»)
 * have a name and a purpose («a bench above the lake», «worn ropes, the ferrymen's story») but stood on bare ground.
 * Each gets its own small landmark (render/landmarks-art.ts draws it) on a free spot at or near its discovery point:
 * off roads, outside villages (their buildings grow over time), clear of WORLD's piers and of every other place, on dry
 * ground; the lakeside ones face the nearest water and, where it is close enough, reach out into it (jetty, mooring
 * posts). Decorative only: nothing saved, no collision.
 * Stages: L1 lake country + camp; L2 Hay Meadow; L3 Old pinewood + Stone Ridge; L4 Warm Coast.
 */

export type PlaceArt =
  | 'fern_circle' | 'pebbles' | 'reed_hide' | 'long_table' | 'jetty' | 'view_bench' | 'mooring'
  | 'paddock' | 'flower_picnic' | 'hay_stack' | 'butterfly_patch' | 'sunset_rock' | 'gateposts' | 'moon_bench' | 'memory_stone'
  | 'pine_arch' | 'workbench' | 'resin_pine' | 'woodpecker_snag' | 'fallen_oak' | 'fern_pool' | 'old_foundation' | 'measure_pole'
  | 'quartz' | 'view_parapet' | 'bridge_pier' | 'log_bench' | 'echo_bowl' | 'snow_cairn'
  | 'bird_platform' | 'salt_marsh' | 'shell_beach' | 'lookout_frame' | 'old_buoy' | 'karst_hole';

export interface PlaceDef {
  /** discovery id in world-map.json */
  id: string;
  art: PlaceArt;
  /** footprint radius (m) that must be free */
  foot: number;
  /** 'face': turn toward the nearest water; 'reach': also reach into it when it is within REACH_M */
  water?: 'face' | 'reach';
  mapId: 'moontrail' | 'florida';
  stage: 1 | 2 | 3 | 4;
  /** a fixed facing (yaw) instead of water / road: a rock that looks west at the sunset */
  face?: number;
  /** facing when no water is near (the coast places look east, toward the sea side and the lighthouse) */
  faceElse?: number;
}

/** L1: lake country + the camp's fern circle. */
export const PLACES: readonly PlaceDef[] = [
  { id: 'camp_fern_circle', art: 'fern_circle', foot: 3.2, mapId: 'moontrail', stage: 1 },
  { id: 'quiet_pebbles', art: 'pebbles', foot: 2.6, water: 'face', mapId: 'moontrail', stage: 1 },
  { id: 'reed_hide', art: 'reed_hide', foot: 2.4, water: 'face', mapId: 'moontrail', stage: 1 },
  { id: 'marta_table', art: 'long_table', foot: 3.4, mapId: 'moontrail', stage: 1 },
  { id: 'fisher_jetty', art: 'jetty', foot: 3, water: 'reach', mapId: 'moontrail', stage: 1 },
  { id: 'lake_view', art: 'view_bench', foot: 1.8, water: 'face', mapId: 'moontrail', stage: 1 },
  { id: 'old_mooring', art: 'mooring', foot: 2.2, water: 'reach', mapId: 'moontrail', stage: 1 },
  // L2: the Hay Meadow (windmill_view already has the windmill, GFX-WINDMILL)
  { id: 'greta_paddock', art: 'paddock', foot: 5, mapId: 'moontrail', stage: 2 },
  { id: 'wildflower_strip', art: 'flower_picnic', foot: 3.5, mapId: 'moontrail', stage: 2 },
  { id: 'hay_bales', art: 'hay_stack', foot: 2.4, mapId: 'moontrail', stage: 2 },
  { id: 'butterfly_hollow', art: 'butterfly_patch', foot: 3, mapId: 'moontrail', stage: 2 },
  { id: 'sunset_rock', art: 'sunset_rock', foot: 2.6, mapId: 'moontrail', stage: 2, face: -Math.PI / 2 },
  { id: 'old_gatepost', art: 'gateposts', foot: 3.2, mapId: 'moontrail', stage: 2 },
  { id: 'moon_picnic', art: 'moon_bench', foot: 2.2, mapId: 'moontrail', stage: 2 },
  { id: 'glade_memory', art: 'memory_stone', foot: 2.4, mapId: 'moontrail', stage: 2 },
  // L3: the Old pinewood and the Stone Ridge
  { id: 'pine_arch', art: 'pine_arch', foot: 3, mapId: 'moontrail', stage: 3 },
  { id: 'saveliy_bench', art: 'workbench', foot: 2.4, mapId: 'moontrail', stage: 3 },
  { id: 'resin_tree', art: 'resin_pine', foot: 2.2, mapId: 'moontrail', stage: 3 },
  { id: 'woodpecker_log', art: 'woodpecker_snag', foot: 2.6, mapId: 'moontrail', stage: 3 },
  { id: 'stormfallen_oak', art: 'fallen_oak', foot: 4.5, mapId: 'moontrail', stage: 3 },
  { id: 'fern_pool', art: 'fern_pool', foot: 3.2, mapId: 'moontrail', stage: 3 },
  { id: 'old_carpenter_stones', art: 'old_foundation', foot: 3.2, mapId: 'moontrail', stage: 3 },
  { id: 'boris_measure', art: 'measure_pole', foot: 1.8, mapId: 'moontrail', stage: 3 },
  { id: 'quartz_outcrop', art: 'quartz', foot: 2.2, mapId: 'moontrail', stage: 3 },
  { id: 'switchback_view', art: 'view_parapet', foot: 2.6, mapId: 'moontrail', stage: 3 },
  { id: 'old_bridge_end', art: 'bridge_pier', foot: 3.2, mapId: 'moontrail', stage: 3 },
  { id: 'alpine_bench', art: 'log_bench', foot: 2.2, mapId: 'moontrail', stage: 3 },
  { id: 'rock_echo', art: 'echo_bowl', foot: 4.2, mapId: 'moontrail', stage: 3 },
  { id: 'ridge_snowline', art: 'snow_cairn', foot: 2.2, mapId: 'moontrail', stage: 3 },
  // L4: the Warm Coast (Florida worlds)
  { id: 'rosa_bird_hide', art: 'bird_platform', foot: 2.6, water: 'face', faceElse: Math.PI / 2, mapId: 'florida', stage: 4 },
  { id: 'salt_grass', art: 'salt_marsh', foot: 3, mapId: 'florida', stage: 4 },
  { id: 'shell_beach', art: 'shell_beach', foot: 3.2, water: 'face', faceElse: Math.PI / 2, mapId: 'florida', stage: 4 },
  { id: 'mangrove_window', art: 'lookout_frame', foot: 2.6, water: 'face', faceElse: Math.PI / 2, mapId: 'florida', stage: 4 },
  { id: 'old_buoy', art: 'old_buoy', foot: 2.4, mapId: 'florida', stage: 4 },
  { id: 'karst_window', art: 'karst_hole', foot: 3.4, mapId: 'florida', stage: 4 },
];

/** Search rings round the discovery point (m) and directions per ring. */
export const SEARCH_MAX = 18;
export const SEARCH_STEP = 2;
export const SEARCH_DIRS = 12;
/** Clearances (m). */
export const VILLAGE_CLEAR = 3;
export const PIER_CLEAR = 12;
export const POI_CLEAR = 3;
/** Water this close (m) counts as «the lake / brook in front»; a 'reach' landmark goes into water within REACH_M. */
export const FACE_M = 60;
export const REACH_M = 12;
/** A 'reach' landmark whose discovery point is this close to the water is built at the shore in front of it. */
export const SHORE_PULL_M = 45;

export const placesOn = (search: string): boolean => new URLSearchParams(search).get('places') !== '0';

export interface PlaceEnv {
  heightAt(x: number, z: number): number;
  roadAt(x: number, z: number): unknown;
  water(x: number, z: number): boolean;
  villages: readonly { id: string; x: number; z: number; radius: number }[];
  poi: readonly { id: string; kind?: string; x: number; z: number; radius?: number }[];
  /** the lake (a 'face' landmark with no water within FACE_M turns toward it: a bench above the lake) */
  lake?: { x: number; z: number };
  /** circles kept clear of the whole footprint (another lane's props at the same places: LEAD's scenic landmarks beside
   *  the region finds, the find markers themselves) */
  keep?: readonly { x: number; z: number; r: number }[];
  /** other ground kept clear (the Meadow crop fields) */
  blocked?(x: number, z: number): boolean;
  /** WORLD's pier lines (shore → moor), kept clear */
  piers?: readonly { shore: { x: number; z: number }; moor: { x: number; z: number } }[];
}

export interface PlaceSpot {
  id: string;
  art: PlaceArt;
  x: number;
  z: number;
  /** local +z points this way (toward the water, or toward the nearest road so it faces the walker) */
  yaw: number;
  /** nearest water in front (world point at the shoreline, distance) or null */
  water: { x: number; z: number; d: number } | null;
  /** a 'reach' landmark whose water is close enough to build out into it */
  reach: boolean;
  stage: number;
}

const segDist = (px: number, pz: number, a: { x: number; z: number }, b: { x: number; z: number }): number => {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
  return Math.hypot(px - a.x - dx * t, pz - a.z - dz * t);
};

/** First hit of `test` scanning 24 directions out to `maxR` (2 m steps): the nearest such point and its direction. */
export function nearestHit(x: number, z: number, maxR: number, test: (x: number, z: number) => boolean): { x: number; z: number; d: number; yaw: number } | null {
  let best: { x: number; z: number; d: number; yaw: number } | null = null;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const sx = Math.sin(a), sz = Math.cos(a);
    for (let r = 1; r <= maxR && (!best || r < best.d); r += 1) {
      const px = x + sx * r, pz = z + sz * r;
      if (test(px, pz)) { best = { x: px, z: pz, d: r, yaw: a }; break; }
    }
  }
  return best;
}

function free(env: PlaceEnv, def: PlaceDef, x: number, z: number, placed: readonly PlaceSpot[]): boolean {
  const pts: [number, number][] = [[x, z]];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; pts.push([x + Math.sin(a) * def.foot, z + Math.cos(a) * def.foot]); }
  for (const [px, pz] of pts) {
    if (env.roadAt(px, pz)) return false;
    if (env.water(px, pz)) return false;
    if (env.blocked?.(px, pz)) return false;
  }
  for (const v of env.villages) if (Math.hypot(v.x - x, v.z - z) < v.radius + def.foot + VILLAGE_CLEAR) return false;
  for (const p of env.piers ?? []) if (segDist(x, z, p.shore, p.moor) < PIER_CLEAR + def.foot) return false;
  for (const q of env.poi) {
    if (q.id === def.id || q.kind === 'discovery') continue;
    if (Math.hypot(q.x - x, q.z - z) < (q.radius ?? 8) + def.foot + POI_CLEAR) return false;
  }
  for (const s of placed) if (Math.hypot(s.x - x, s.z - z) < def.foot + 4) return false;
  for (const k of env.keep ?? []) if (Math.hypot(k.x - x, k.z - z) < k.r + def.foot) return false;
  return true;
}

/** The landmarks of one world (deterministic: no seed, the same terrain rules every client sees). */
export function placeSpots(env: PlaceEnv, mapId: string, defs: readonly PlaceDef[] = PLACES): PlaceSpot[] {
  const out: PlaceSpot[] = [];
  for (const def of defs) {
    if (def.mapId !== mapId) continue;
    const p = env.poi.find((q) => q.id === def.id);
    if (!p) continue;
    // a jetty or mooring belongs on the shore: start the search just behind the waterline in front of the discovery
    let ox = p.x, oz = p.z;
    if (def.water === 'reach') {
      const w0 = nearestHit(p.x, p.z, SHORE_PULL_M, env.water);
      if (w0 && w0.d > REACH_M - 2) { ox = w0.x - Math.sin(w0.yaw) * (def.foot + 1.5); oz = w0.z - Math.cos(w0.yaw) * (def.foot + 1.5); }
    }
    let at: { x: number; z: number } | null = null;
    for (let r = 0; r <= SEARCH_MAX && !at; r += SEARCH_STEP) {
      const n = r === 0 ? 1 : SEARCH_DIRS;
      for (let k = 0; k < n && !at; k++) {
        const a = (k / n) * Math.PI * 2 + r * 0.37;
        const x = ox + Math.sin(a) * r, z = oz + Math.cos(a) * r;
        if (free(env, def, x, z, out)) at = { x, z };
      }
    }
    if (!at) continue;
    const wet = def.water ? nearestHit(at.x, at.z, FACE_M, env.water) : null;
    const road = wet ? null : nearestHit(at.x, at.z, 40, (x, z) => !!env.roadAt(x, z));
    const lakeYaw = def.water && !wet && env.lake && def.faceElse === undefined ? Math.atan2(env.lake.x - at.x, env.lake.z - at.z) : null;
    out.push({
      id: def.id, art: def.art, x: at.x, z: at.z,
      yaw: def.face ?? (wet ? wet.yaw : lakeYaw ?? def.faceElse ?? (road ? road.yaw : 0)),
      water: wet ? { x: wet.x, z: wet.z, d: wet.d } : null,
      reach: def.water === 'reach' && !!wet && wet.d <= REACH_M,
      stage: def.stage,
    });
  }
  return out;
}

/**
 * Where LEAD's scenic landmarks stand (render/world2/landmarks-live.ts, the same formula, read only): 6 m beside each
 * region find and 9 m beside each dungeon entrance; with the find markers themselves: circles our footprints keep clear of.
 */
export function leadLandmarkKeep(finds: readonly { id: string; x: number; z: number }[], dungeons: readonly { id: string; x: number; z: number }[]): { x: number; z: number; r: number }[] {
  const out: { x: number; z: number; r: number }[] = [];
  const at = (id: string, x: number, z: number, d: number): void => {
    let h = 0;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
    const a = (((h >>> 0) >>> 3) % 628) / 100;
    out.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r: 3.5 });
  };
  for (const f of finds) { at(f.id, f.x, f.z, 6); out.push({ x: f.x, z: f.z, r: 1.3 }); }
  for (const d of dungeons) at(d.id, d.x, d.z, 9);
  return out;
}
