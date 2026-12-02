/** Mulberry32 — deterministic PRNG from seed (no DOM). */
export interface Rng {
  next(): number;
  range(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
  /** Internal counter, so a snapshot can resume the exact sequence. */
  getState(): number;
  setState(t: number): void;
}

export function createRng(seed: number): Rng {
  let t = seed >>> 0;
  const next = () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), t | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    getState: () => t >>> 0,
    setState: (v) => {
      t = v >>> 0;
    },
    range(min, max) {
      return min + next() * (max - min);
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)]!;
    },
  };
}