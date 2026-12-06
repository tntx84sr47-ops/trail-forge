import { describe, it, expect } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';

/**
 * Family worlds must not shift. Preserve the original bitwise signatures on the Linux x64 reference runner.
 * Elsewhere, hash the same samples at millimetre resolution to tolerate differences in floating-point library results.
 */
const GOLDEN: Record<string, string> = {
  '1|moontrail|v2': 'b63cb770|13e27d36',
  '20260412|moontrail|v2': '288e86d4|f18f7fe9',
  '7|moontrail|v1': '5835fbce|811c9dc5',
  '7|florida|v1': 'b189eb25|811c9dc5',
  '99|florida|v2': 'f6416b2d|4eb1c001',
};
// Derived from the unchanged G165 terrain implementation, not from candidate terrain changes.
const MILLIMETRE_GOLDEN: Record<string, string> = {
  '1|moontrail|v2': 'b73f6001|f6dbb48b',
  '20260412|moontrail|v2': 'a56c9853|6c87ba16',
  '7|moontrail|v1': '9845734a|811c9dc5',
  '7|florida|v1': 'b02f09c7|811c9dc5',
  '99|florida|v2': '7ad67b38|8cd6a35',
};
const bitwise = process.platform === 'linux' && process.arch === 'x64';
const fnvWord = (h: number, word: number) => Math.imul(h ^ word, 16777619) >>> 0;
const fnvBits = (h: number, v: number) => {
  const u = new Uint32Array(new Float64Array([v]).buffer);
  for (const w of u) h = fnvWord(h, w);
  return h;
};
const fnv = bitwise ? fnvBits : (h: number, v: number) => fnvWord(h, Math.round(v * 1000));
const expected = bitwise ? GOLDEN : MILLIMETRE_GOLDEN;

describe('audit B — terrain matches the recorded worlds', () => {
  for (const key of Object.keys(expected)) {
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
      expect(`${h.toString(16)}|${r.toString(16)}`).toBe(expected[key]);
    });
  }
});
