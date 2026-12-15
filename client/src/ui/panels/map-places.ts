/**
 * WORLD MAP-REAL-12: the landmarks LIVEOPS placed in 3D, on the v2 world map and the round minimap.
 * - A found discovery (fog of war, `discovered` = poi:<id>) is drawn as a small printed-map glyph for its landmark
 *   (pier, bench, stone, tree, ring, post) at the exact spot GFX-PLACES built it (placeSpots, read-only import).
 * - The Warm Coast lighthouse (GFX-LIGHTHOUSE): a chart lighthouse symbol, always shown — it is seen from the whole coast.
 * - The Florida mangrove belt (GFX-MANGROVES): dark-green swamp dots, one per tree.
 * Same rules as the 3D layers, so a symbol on the map is a thing you can walk to; ?places=0 / ?lighthouse=0 /
 * ?mangroves=0 (the 3D switches) hide them here too.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { piers } from '@shared/world/docks.ts';
import { findsOn, regionFinds } from '@shared/world/region-packs.ts';
import { questSitesV2 } from '@shared/quest-sites.ts';
import worldMap from '../../../../data/world-map.json';
import { fieldLayout, insideField } from '../../render/fields-model.ts';
import { millSite } from '../../render/windmill-model.ts';
import { leadLandmarkKeep, placesOn, placeSpots, type PlaceArt, type PlaceEnv, type PlaceSpot } from '../../render/places-model.ts';
import { LANTERN_SIGNAL, lighthouseOn, MAP_ID as LIGHT_MAP, towerSite } from '../../render/lighthouse-model.ts';
import { mangroveSpots, mangrovesOn, MAP_ID as MANGROVE_MAP, type MangroveEnv } from '../../render/mangroves-model.ts';

/** Glyph families: a printed map does not draw 35 different icons, it draws a handful of conventional signs. */
export type Glyph = 'pier' | 'bench' | 'stone' | 'tree' | 'ring' | 'post';
export const GLYPH: Record<PlaceArt, Glyph> = {
  jetty: 'pier', mooring: 'pier', bridge_pier: 'pier', bird_platform: 'pier',
  long_table: 'bench', view_bench: 'bench', moon_bench: 'bench', log_bench: 'bench', workbench: 'bench', flower_picnic: 'bench',
  pebbles: 'stone', sunset_rock: 'stone', memory_stone: 'stone', quartz: 'stone', snow_cairn: 'stone', echo_bowl: 'stone',
  old_foundation: 'stone', karst_hole: 'stone', view_parapet: 'stone',
  pine_arch: 'tree', resin_pine: 'tree', woodpecker_snag: 'tree', fallen_oak: 'tree',
  fern_circle: 'ring', fern_pool: 'ring', butterfly_patch: 'ring', salt_marsh: 'ring', shell_beach: 'ring',
  gateposts: 'post', measure_pole: 'post', paddock: 'post', hay_stack: 'post', lookout_frame: 'post', old_buoy: 'post', reed_hide: 'post',
};

export interface MapPlaces {
  spots: PlaceSpot[];
  light: { x: number; z: number } | null;
  mangroves: { x: number; z: number }[];
}

let cache: { key: string; v: MapPlaces } | null = null;
export const mapPlacesStats = { key: '', spots: 0, ids: [] as string[], light: false, mangroves: 0, glyphs: 0, mini: 0, ms: 0 };

const on = (f: (s: string) => boolean): boolean => typeof location === 'undefined' || f(location.search);

/** The landmarks of a v2 world (cached per world); empty on v1. */
export function placesFor(st: Pick<GameState, 'seed' | 'mapId' | 'worldV' | 'villages' | 'camp'>): MapPlaces {
  const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
  if (cache?.key === key) return cache.v;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const v: MapPlaces = { spots: [], light: null, mangroves: [] };
  const c = st.worldV === 2 ? createHeightContext(st.seed, st.mapId, 2) : null;
  const w = c?.world2;
  if (c && w) {
    if (on(placesOn)) {
      // the same env render/places.ts builds (piers, LEAD's landmark keep-offs, the Meadow crops)
      const env: PlaceEnv = {
        heightAt: (x, z) => w.heightAt(x, z),
        roadAt: (x, z) => w.roadAt(x, z),
        water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry',
        villages: w.villages,
        poi: w.poi,
        lake: c.lake,
        piers: piers(st as GameState, c) ?? [],
      };
      const dungeons = (worldMap as unknown as { dungeonEntrances?: { id: string; x: number; z: number }[] }).dungeonEntrances ?? [];
      env.keep = findsOn(st as GameState) ? leadLandmarkKeep(regionFinds(c), dungeons) : [];
      const mill = st.mapId === 'moontrail' ? millSite(env) : null;
      const fields = st.mapId === 'moontrail' ? fieldLayout({ ...env, regionAt: (x, z) => w.regionAt(x, z) }, st.seed, mill) : [];
      env.blocked = (x, z) => (!!mill && Math.hypot(x - mill.x, z - mill.z) < 14) || fields.some((f) => insideField(f, x, z, 1));
      v.spots = placeSpots(env, st.mapId);
    }
    if (st.mapId === LIGHT_MAP && on(lighthouseOn)) {
      const lantern = questSitesV2(st.seed, st.mapId).find((s) => s.signal === LANTERN_SIGNAL);
      if (lantern) {
        const s = towerSite(lantern, (x, z) => w.heightAt(x, z));
        v.light = { x: s.x, z: s.z };
      }
    }
    if (st.mapId === MANGROVE_MAP && on(mangrovesOn)) v.mangroves = mangroveSpots(w as unknown as MangroveEnv, st.seed).map((m) => ({ x: m.x, z: m.z }));
  }
  cache = { key, v };
  Object.assign(mapPlacesStats, { key, spots: v.spots.length, ids: v.spots.map((q) => q.id), light: !!v.light, mangroves: v.mangroves.length, ms: Math.round((typeof performance !== 'undefined' ? performance.now() : 0) - t0) });
  return v;
}

const INK = '#4a3720';
const PAPER = 'rgba(255,248,225,.95)';

/** One glyph on a small paper disc (r: disc radius in px); `yaw` turns the pier toward its water. */
export function drawGlyph(ctx: CanvasRenderingContext2D, g: Glyph, x: number, y: number, r: number, yaw = 0): void {
  ctx.save();
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const u = r * 0.6;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, r / 4);
  ctx.beginPath();
  switch (g) {
    case 'pier': { // a jetty: a plank line toward the water and a cross-head
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      ctx.moveTo(x - dx * u, y - dz * u);
      ctx.lineTo(x + dx * u, y + dz * u);
      ctx.moveTo(x + dx * u - dz * u * 0.6, y + dz * u + dx * u * 0.6);
      ctx.lineTo(x + dx * u + dz * u * 0.6, y + dz * u - dx * u * 0.6);
      ctx.stroke();
      break;
    }
    case 'bench': // a seat with two legs
      ctx.moveTo(x - u, y - u * 0.15);
      ctx.lineTo(x + u, y - u * 0.15);
      ctx.moveTo(x - u * 0.65, y - u * 0.15);
      ctx.lineTo(x - u * 0.65, y + u * 0.6);
      ctx.moveTo(x + u * 0.65, y - u * 0.15);
      ctx.lineTo(x + u * 0.65, y + u * 0.6);
      ctx.stroke();
      break;
    case 'stone': // a boulder
      ctx.moveTo(x - u, y + u * 0.55);
      ctx.lineTo(x - u * 0.45, y - u * 0.55);
      ctx.lineTo(x + u * 0.35, y - u * 0.7);
      ctx.lineTo(x + u, y + u * 0.55);
      ctx.closePath();
      ctx.fill();
      break;
    case 'tree': // a pine: triangle on a trunk
      ctx.moveTo(x, y - u);
      ctx.lineTo(x + u * 0.7, y + u * 0.4);
      ctx.lineTo(x - u * 0.7, y + u * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(x - r / 10, y + u * 0.4, r / 5, u * 0.5);
      break;
    case 'ring': // a ring of ferns / shells: dots round a centre
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        ctx.moveTo(x + Math.sin(a) * u + r / 7, y + Math.cos(a) * u);
        ctx.arc(x + Math.sin(a) * u, y + Math.cos(a) * u, r / 7, 0, Math.PI * 2);
      }
      ctx.fill();
      break;
    case 'post': // two posts and a rail
      ctx.moveTo(x - u * 0.6, y - u);
      ctx.lineTo(x - u * 0.6, y + u * 0.8);
      ctx.moveTo(x + u * 0.6, y - u);
      ctx.lineTo(x + u * 0.6, y + u * 0.8);
      ctx.moveTo(x - u * 0.6, y - u * 0.3);
      ctx.lineTo(x + u * 0.6, y - u * 0.3);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

/** A chart lighthouse: a red-and-white banded tower with three light rays (r: half height in px). */
export function drawLighthouse(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, dim = false): void {
  ctx.save();
  ctx.globalAlpha = dim ? 0.9 : 1;
  // light rays (the chart «flare»)
  ctx.strokeStyle = '#e8b62a';
  ctx.lineWidth = Math.max(1, r / 5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const a of [-0.9, 0, 0.9]) {
    ctx.moveTo(x + Math.sin(a) * r * 0.75, y - r * 0.7 - Math.cos(a) * r * 0.75);
    ctx.lineTo(x + Math.sin(a) * r * 1.35, y - r * 0.7 - Math.cos(a) * r * 1.35);
  }
  ctx.stroke();
  // tapered tower in three bands
  const top = y - r * 0.55, bot = y + r, wt = r * 0.22, wb = r * 0.42;
  const at = (t: number) => ({ y: top + (bot - top) * t, w: wt + (wb - wt) * t });
  for (let b = 0; b < 3; b++) {
    const a = at(b / 3), c = at((b + 1) / 3);
    ctx.fillStyle = b % 2 ? '#f6f0e0' : '#c0392b';
    ctx.beginPath();
    ctx.moveTo(x - a.w, a.y);
    ctx.lineTo(x + a.w, a.y);
    ctx.lineTo(x + c.w, c.y);
    ctx.lineTo(x - c.w, c.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - wt, top);
  ctx.lineTo(x - wb, bot);
  ctx.lineTo(x + wb, bot);
  ctx.lineTo(x + wt, top);
  ctx.closePath();
  ctx.stroke();
  // lantern room
  ctx.fillStyle = '#ffd96a';
  ctx.fillRect(x - wt, top - r * 0.3, wt * 2, r * 0.3);
  ctx.strokeRect(x - wt, top - r * 0.3, wt * 2, r * 0.3);
  ctx.restore();
}

/** The minimap turns heading-up, so its tile gets a sign that reads at any angle: a chart light star (lamp + 8 rays). */
export function drawLightStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.strokeStyle = '#ffd96a';
  ctx.lineWidth = Math.max(1, r / 4.5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.moveTo(x + Math.sin(a) * r * 0.55, y + Math.cos(a) * r * 0.55);
    ctx.lineTo(x + Math.sin(a) * r, y + Math.cos(a) * r);
  }
  ctx.stroke();
  ctx.fillStyle = '#c0392b';
  ctx.strokeStyle = '#f6f0e0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Mangroves: a dark-green swamp dot per tree. Returns the count drawn. */
export function drawMangroves(ctx: CanvasRenderingContext2D, trees: readonly { x: number; z: number }[], X: (x: number) => number, Z: (z: number) => number, k: number, dim = false): number {
  if (!trees.length) return 0;
  ctx.save();
  // the paper map: deep swamp green, bigger than the woods' canopy dots; the dark HUD tile: light dots so they read
  ctx.fillStyle = dim ? 'rgba(170,215,160,.6)' : 'rgba(22,58,40,.85)';
  const r = dim ? 1.1 : Math.max(1.7, Math.min(2.6, k * 2.2));
  ctx.beginPath();
  for (const t of trees) {
    const x = X(t.x), y = Z(t.z);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
  return trees.length;
}

/** Glyph disc radius on the world map. */
export const glyphR = (side: number): number => Math.max(5, Math.round(side / 70));
export const lightR = (side: number): number => Math.max(7, Math.round(side / 45));

if (typeof window !== 'undefined') (window as unknown as { __tfMapPlaces?: unknown }).__tfMapPlaces = mapPlacesStats;
