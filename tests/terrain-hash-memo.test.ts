import { describe, it, expect } from 'vitest';
import { hash } from '../shared/terrain.ts';

const formula = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

describe('terrain hash memo (T-36 perf): bit-identical to the formula', () => {
  it('random, lattice-like, colliding, repeated and special arguments', () => {
    const ns: number[] = [0, -0, 1, -1, 0.5, 1e9, -1e9, 2 ** 31, -(2 ** 31), 2 ** 40 + 3, 1e-9, NaN, Infinity];
    let a = 1;
    for (let k = 0; k < 20000; k++) {
      a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
      const xi = (a % 4000) - 2000;
      const zi = ((a >>> 11) % 4000) - 2000;
      ns.push(xi * 374761 + zi * 668265 + 42 + (k % 5) * 19); // noise2 corner keys
      ns.push(xi + (a % 1000) / 1000); // non-integer arguments (gameplay uses hash(x + t))
    }
    // the same slot for different keys: n and n + 2^32 share (n | 0)
    ns.push(12345, 12345 + 2 ** 32, 12345);
    for (let pass = 0; pass < 3; pass++)
      for (const n of ns) {
        const want = formula(n);
        expect(Object.is(hash(n), want) || (Number.isNaN(want) && Number.isNaN(hash(n)))).toBe(true);
      }
  });
});
