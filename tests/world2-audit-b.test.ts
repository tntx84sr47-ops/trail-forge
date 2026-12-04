import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';

/**
 * T-36 audit B — terrain heights are frozen: family worlds must never change under them. Golden FNV hashes of 20 000
 * random samples per world (heightAt; v2 also roadAt / riverAt), recorded before the audit-B allocation refactor
 * (regionElevation precomputed fields, allocation-free river/road scans in shared/world/model.ts).
 */
const GOLDEN: Record<string, string> = {
  '1|moontrail|v2': 'b63cb770|13e27d36',
  '20260412|moontrail|v2': '288e86d4|f18f7fe9',
  '7|moontrail|v1': '5835fbce|811c9dc5',
  '7|florida|v1': 'b189eb25|811c9dc5',
  '99|florida|v2': 'f6416b2d|4eb1c001',
};
const fnv = (h: number, v: number) => {
  const u = new Uint32Array(new Float64Array([v]).buffer);
  for (const w of u) {
    h ^= w;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
};

describe('audit B — terrain is bit-identical to the recorded worlds', () => {
  for (const key of Object.keys(GOLDEN)) {
    it(key, () => {
      const [seedS, map, vS] = key.split('|') as [string, 'moontrail' | 'florida', string];
      const seed = Number(seedS);
      const c = createHeightContext(seed, map, vS === 'v2' ? 2 : 1);
      let a = (seed * 2654435761) >>> 0;
      const rnd = () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296;
      let h = 2166136261;
      let r = 2166136261;
      for (let i = 0; i < 20000; i++) {
        const x = (rnd() * 2 - 1) * 1000;
        const z = (rnd() * 2 - 1) * 1000;
        h = fnv(h, c.heightAt(x, z));
      }
      if (c.world2)
        for (let i = 0; i < 20000; i++) {
          const x = (rnd() * 2 - 1) * 1000;
          const z = (rnd() * 2 - 1) * 1000;
          const rd = c.world2.roadAt(x, z);
          const rv = c.world2.riverAt(x, z);
          r = fnv(r, rd ? rd.d + rd.y * 3 + rd.w * 7 + rd.road.halfWidth : -1);
          r = fnv(r, rv ? rv.d + rv.surface * 3 + rv.depth * 7 : -1);
        }
      expect(`${h.toString(16)}|${r.toString(16)}`).toBe(GOLDEN[key]);
    });
  }
});
