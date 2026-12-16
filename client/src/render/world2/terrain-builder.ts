/**
 * T-36 W6 + WE10b — the worker's terrain state, pure (no DOM, no three), so root tests can run it.
 * `build(cx, cz)` makes a graded grid and the `from` surface for the morph (the last grid sampled at the new
 * vertices). `applyDelta(delta)` swaps in a newer earthworks delta (only a newer rev), drops the cached samples in the
 * changed tiles and tells the caller to rebuild at the current centre; the morph then raises or lowers the ground
 * there over MORPH_SEC instead of popping. Not used by the game until the WE10b hooks are approved.
 */
import type { HeightContext } from '@shared/terrain.ts';
import { createLiveTerrain, tileRect } from '@shared/world/terrain-live.ts';
import type { TerrainDelta } from '@shared/world/terrain-delta.ts';
import { buildGraded, GRADED_BANDS, morphFrom, SampleCache, type GradedMesh, type Sampler, type Tier } from './terrain-graded';
import type { LieField } from '@shared/world/v1-meadow-lie.ts'; // W121

export interface GradedBuilder {
  build(cx: number, cz: number): { mesh: GradedMesh; from: Float32Array | null; hits: number; misses: number };
  /** Returns the changed tile keys (the caller rebuilds at `centre()`), or null when the delta was refused. */
  applyDelta(d: TerrainDelta): string[] | null;
  centre(): { cx: number; cz: number } | null;
}

export function createGradedBuilder(base: HeightContext, tier: Tier, half: number, last: GradedMesh | null = null, delta: TerrainDelta | null = null, lie: LieField | null = null): GradedBuilder {
  const live = createLiveTerrain(base, delta);
  // heightAt goes through live.ctx on every call, so an applied delta is seen without rebuilding the sampler
  const sampler: Sampler = { heightAt: (x, z) => live.ctx.heightAt(x, z), regionAt: (x, z) => base.world2!.regionAt(x, z), waterLevel: base.waterLevel, lake: base.lake, riverAt: (x, z) => base.world2!.riverAt(x, z), lie };
  const cache = new SampleCache(sampler);
  let prev = last;
  return {
    build(cx, cz) {
      const h0 = cache.hits;
      const m0 = cache.misses;
      const mesh = buildGraded(GRADED_BANDS[tier], cx, cz, half, cache, sampler);
      const from = prev ? morphFrom(prev, mesh) : null;
      // keep our own copy of xs/zs/pos for the next morph; the caller may transfer the mesh buffers away
      prev = { ...mesh, pos: mesh.pos.slice(), xs: mesh.xs.slice(), zs: mesh.zs.slice() };
      return { mesh, from, hits: cache.hits - h0, misses: cache.misses - m0 };
    },
    applyDelta(d) {
      const keys = live.apply(d);
      if (!keys) return null;
      for (const k of keys) {
        const r = tileRect(k);
        cache.dropRect(r.x0, r.z0, r.x1, r.z1);
      }
      return keys;
    },
    centre() {
      return prev ? { cx: prev.cx, cz: prev.cz } : null;
    },
  };
}
