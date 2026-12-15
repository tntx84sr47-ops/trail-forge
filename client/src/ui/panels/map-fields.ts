/**
 * WORLD MAP-REAL-11: the Meadow crop fields (LIVEOPS GFX-FIELDS) and the windmill (GFX-WINDMILL) on the v2 world map and
 * the round minimap. Same layout as the 3D world: fieldLayout + millSite from their pure models (read-only imports), so
 * a strip of wheat on the map is a strip of wheat in the world. Printed-map tints per crop, a darker headland outline,
 * and a small four-sail mill symbol. ?fields=0 (the 3D switch) hides them here too.
 */
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { fieldLayout, fieldPoint, fieldsOn, MAP_ID, type Crop, type Field, type FieldEnv } from '../../render/fields-model.ts';
import { millSite } from '../../render/windmill-model.ts';

/** Map tints (sRGB, a printed-map palette rather than the 3D linear colours). */
export const FIELD_TINT: Record<Crop, string> = {
  wheat: '#d9b75a',
  barley: '#e3cf8a',
  oats: '#9fb35a',
  plough: '#8a6a4a',
  stubble: '#cdb27a',
};

export interface MapFarm {
  fields: Field[];
  mill: { x: number; z: number } | null;
}

let cache: { key: string; farm: MapFarm } | null = null;
export const mapFieldsStats = { key: '', fields: 0, mill: false, drawn: 0, mini: 0 };

/** The farm of a v2 Moontrail world (cached per seed); empty elsewhere or with ?fields=0. */
export function farmFor(seed: number, mapId: string, worldV: number | undefined): MapFarm {
  const key = `${seed}|${mapId}|${worldV ?? 1}`;
  if (cache?.key === key) return cache.farm;
  let farm: MapFarm = { fields: [], mill: null };
  const on = typeof location === 'undefined' || fieldsOn(location.search);
  if (on && mapId === MAP_ID && worldV === 2) {
    const c = createHeightContext(seed, mapId, 2);
    const w = c.world2;
    if (w) {
      const env: FieldEnv = {
        heightAt: (x, z) => w.heightAt(x, z),
        roadAt: (x, z) => w.roadAt(x, z),
        regionAt: (x, z) => w.regionAt(x, z),
        water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry',
        villages: w.villages,
        poi: w.poi,
      };
      const mill = millSite(env);
      farm = { fields: fieldLayout(env, seed, mill), mill: mill ? { x: mill.x, z: mill.z } : null };
    }
  }
  cache = { key, farm };
  mapFieldsStats.key = key;
  mapFieldsStats.fields = farm.fields.length;
  mapFieldsStats.mill = !!farm.mill;
  return farm;
}

function fieldPath(ctx: CanvasRenderingContext2D, f: Field, X: (x: number) => number, Z: (z: number) => number): void {
  ctx.beginPath();
  const cs: [number, number][] = [
    [-f.len / 2, -f.wid / 2],
    [f.len / 2, -f.wid / 2],
    [f.len / 2, f.wid / 2],
    [-f.len / 2, f.wid / 2],
  ];
  cs.forEach(([u, v], i) => {
    const p = fieldPoint(f, u, v);
    if (i) ctx.lineTo(X(p.x), Z(p.z));
    else ctx.moveTo(X(p.x), Z(p.z));
  });
  ctx.closePath();
}

/** World map: the field patchwork (under the trails) and the mill symbol. `alpha` < 1 on the dim minimap tile. */
export function drawFarm(ctx: CanvasRenderingContext2D, farm: MapFarm, X: (x: number) => number, Z: (z: number) => number, k: number, dim = false): number {
  ctx.save();
  for (const f of farm.fields) {
    fieldPath(ctx, f, X, Z);
    ctx.fillStyle = FIELD_TINT[f.crop];
    ctx.globalAlpha = dim ? 0.55 : 0.85;
    ctx.fill();
    ctx.globalAlpha = dim ? 0.5 : 0.7;
    ctx.strokeStyle = dim ? '#3b2e18' : '#7a6235'; // the trampled headland round each field
    ctx.lineWidth = Math.max(0.6, Math.min(1.5, k * 2));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (farm.mill) drawMill(ctx, X(farm.mill.x), Z(farm.mill.z), dim ? 3.5 : Math.max(4, Math.min(7, k * 14)), dim);
  ctx.restore();
  return farm.fields.length;
}

/** A small windmill: a dot for the tower and four sails as a diagonal cross. */
function drawMill(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, dim: boolean): void {
  ctx.strokeStyle = dim ? '#e8d9b0' : '#4a3720';
  ctx.lineWidth = Math.max(1, r / 3.5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r, y - r);
  ctx.lineTo(x + r, y + r);
  ctx.moveTo(x + r, y - r);
  ctx.lineTo(x - r, y + r);
  ctx.stroke();
  ctx.fillStyle = dim ? '#e8d9b0' : '#6b4a2a';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

if (typeof window !== 'undefined') (window as unknown as { __tfMapFields?: unknown }).__tfMapFields = mapFieldsStats;
