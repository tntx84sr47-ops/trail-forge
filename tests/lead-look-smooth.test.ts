import { describe, expect, it } from 'vitest';
import { LookSmoother } from '../client/src/input/look-smooth.ts';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('touch look smoothing', () => {
  it('keeps the total rotation exactly (nothing lost, nothing added)', () => {
    const s = new LookSmoother();
    let got = 0;
    for (let i = 0; i < 20; i++) {
      s.add(0.01, 0);
      got += s.take(1 / 60).dx;
    }
    for (let i = 0; i < 60; i++) got += s.take(1 / 60).dx; // let the tail drain
    expect(got).toBeCloseTo(0.2, 6);
    expect(s.pending().dx).toBe(0);
  });
  it('uneven event cadence (0,2,0,2,... events per frame) gives an even camera speed', () => {
    const raw = new LookSmoother(1e-4); // ~no smoothing: the old behaviour
    const eased = new LookSmoother();
    const a: number[] = [];
    const b: number[] = [];
    for (let i = 0; i < 120; i++) {
      const burst = i % 2 === 0 ? 0 : 0.02; // same finger speed, events land in alternate frames
      raw.add(burst, 0);
      eased.add(burst, 0);
      a.push(raw.take(1 / 60).dx);
      b.push(eased.take(1 / 60).dx);
    }
    const jitter = (xs: number[]) => {
      const t = xs.slice(20);
      const m = sum(t) / t.length;
      return Math.sqrt(sum(t.map((x) => (x - m) ** 2)) / t.length);
    };
    expect(jitter(b)).toBeLessThan(jitter(a) * 0.5);
  });
  it('is frame-rate independent for the same input', () => {
    const run = (fps: number) => {
      const s = new LookSmoother();
      s.add(0.3, 0);
      let t = 0;
      let got = 0;
      while (t < 0.1) {
        got += s.take(1 / fps).dx;
        t += 1 / fps;
      }
      return got;
    };
    expect(Math.abs(run(30) - run(120))).toBeLessThan(0.01);
  });
  it('no input means no movement, and dt 0 moves nothing', () => {
    const s = new LookSmoother();
    expect(s.take(0.016)).toEqual({ dx: 0, dy: 0 });
    s.add(1, 1);
    expect(s.take(0)).toEqual({ dx: 0, dy: 0 });
  });
});
