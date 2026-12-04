/**
 * T-36 W6 — builds the graded v2 terrain grid off the main thread (see ./terrain-graded.ts).
 * Messages in:  { type: 'init', seed, mapId, tier, half }  then  { type: 'build', id, cx, cz }.
 * Messages out: { type: 'built', id, mesh, from, ms, hits, misses } (typed arrays transferred).
 * The worker keeps the last grid it sent, so `from` (old surface under the new vertices) matches what the page shows.
 */
import { createHeightContext } from '@shared/terrain.ts';
import type { MapId } from '@shared/types.ts';
import { buildGraded, GRADED_BANDS, morphFrom, SampleCache, type GradedMesh, type Sampler, type Tier } from './terrain-graded';

let sampler: Sampler | null = null;
let cache: SampleCache | null = null;
let tier: Tier = 'medium';
let half = 1100;
let last: GradedMesh | null = null;

type In =
  | { type: 'init'; seed: number; mapId: MapId; tier: Tier; half: number; last?: GradedMesh }
  | { type: 'build'; id: number; cx: number; cz: number };

self.onmessage = (e: MessageEvent<In>) => {
  const m = e.data;
  if (m.type === 'init') {
    const c = createHeightContext(m.seed, m.mapId, 2);
    sampler = { heightAt: c.heightAt, regionAt: (x, z) => c.world2!.regionAt(x, z), waterLevel: c.waterLevel, lake: c.lake };
    cache = new SampleCache(sampler);
    tier = m.tier;
    half = m.half;
    last = m.last ?? null;
    return;
  }
  if (!sampler || !cache) return;
  const t0 = performance.now();
  const h0 = cache.hits;
  const m0 = cache.misses;
  const mesh = buildGraded(GRADED_BANDS[tier], m.cx, m.cz, half, cache, sampler);
  const from = last ? morphFrom(last, mesh) : null;
  // keep our own copy of xs/zs/pos for the next morph; the rest goes over
  last = { ...mesh, pos: mesh.pos.slice(), xs: mesh.xs.slice(), zs: mesh.zs.slice() };
  const ms = performance.now() - t0;
  const transfer: ArrayBuffer[] = [mesh.pos.buffer, mesh.nor.buffer, mesh.uv.buffer, mesh.splat.buffer, mesh.tint.buffer, mesh.xs.buffer, mesh.zs.buffer];
  if (from) transfer.push(from.buffer);
  (self as unknown as Worker).postMessage({ type: 'built', id: m.id, mesh, from, ms, hits: cache.hits - h0, misses: cache.misses - m0 }, transfer);
};
