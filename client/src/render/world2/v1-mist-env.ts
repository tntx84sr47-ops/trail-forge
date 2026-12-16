/**
 * WORLD W116 BROOK-VALLEY — the family (v1) world's water as GFX-MIST (LIVEOPS) sees it: the drawn lake square at its
 * level and the W112 brooks as rivers (their centre lines with the water surface). Pure (no three.js), root-testable.
 * GFX-MIST is v2-only today (render/mist-env.ts returns null on v1); with one line there
 * (`if (st.worldV !== 2) return v1MistEnv(st);`, requested of LIVEOPS) the dawn mist lies on the family world too.
 */
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { V1_BROOK, v1BrooksOf } from '@shared/world/v1-brook.ts';
import type { MistEnv } from '../mist-model.ts';

/** Half-size of the v1 play area the low-ground mist looks over (m). */
export const V1_MIST_HALF = 540;

export function v1MistEnv(st: GameState): MistEnv | null {
  if (st.worldV === 2) return null;
  const c = createHeightContext(st.seed, st.mapId, 1);
  const brooks = /[?&]brook=0/.test(globalThis.location?.search ?? '') ? [] : v1BrooksOf(st);
  const h = V1_BROOK.lakeHalfM;
  return {
    rivers: brooks.map((b) => ({
      id: b.id,
      width: b.pts.reduce((s, p) => s + p.w, 0) / Math.max(1, b.pts.length),
      pts: b.pts.map((p) => ({ x: p.x, z: p.z, s: p.s, surface: Math.max(c.waterLevel, c.heightAt(p.x, p.z)) + 0.05 })),
    })),
    height: c.heightAt,
    half: V1_MIST_HALF,
    lake: { x: c.lake.x, z: c.lake.z, level: c.waterLevel, radius: h, inLake: (x, z) => Math.abs(x - c.lake.x) <= h && Math.abs(z - c.lake.z) <= h && c.heightAt(x, z) < c.waterLevel },
  };
}
