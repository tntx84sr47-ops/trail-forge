import { describe, it, expect } from 'vitest';
import { DynRes } from '../client/src/render/dyn-res.ts';

// LEAD perf (owner 2026-12-07: "better quality, not worse"): keep the tier, move only the render density.
describe('dynamic resolution', () => {
  const run = (d: DynRes, ms: number, from: number, to: number) => { const out: number[] = []; for (let t = from; t <= to; t += ms) { const r = d.frame(t, ms); if (r !== null) out.push(r); } return out; };
  it('slow frames step the density down by 0.1 per 2 s window, never below 1.2', () => {
    const d = new DynRes(2);
    const steps = run(d, 22, 0, 30_000);
    expect(steps[0]).toBeCloseTo(1.9, 5);
    expect(d.current).toBeCloseTo(1.2, 5);
  });
  it('clearly fast frames climb back to the tier cap, never above it; 60 Hz frames hold steady', () => {
    const d = new DynRes(2);
    run(d, 22, 0, 30_000);
    run(d, 10, 30_000, 60_000);
    expect(d.current).toBeCloseTo(2, 5);
    const e = new DynRes(2); run(e, 22, 0, 4100); const held = e.current;
    run(e, 16.7, 4100, 30_000);
    expect(e.current).toBeCloseTo(held, 5);
  });
  it('a new tier cap never raises the density above the cap', () => {
    const d = new DynRes(2); d.setCap(1.5); expect(d.current).toBe(1.5);
  });

  it('stage 2: still slow after 3 windows at the floor -> lite on; clearly fast again -> lite off; never on above the floor', () => {
    const d = new DynRes(2);
    let t = 0;
    const run = (ms: number, windows: number) => { for (let w = 0; w < windows; w++) for (let i = 0; i < 125; i++) { t += 16; d.frame(t, ms); } };
    for (let i = 0; i < 20 && d.current > 1.2; i++) run(25, 1); // 2 -> 1.2 floor
    expect(d.current).toBe(1.2);
    expect(d.lite).toBe(false);
    run(25, 3);
    expect(d.lite).toBe(true);
    run(10, 2);
    expect(d.lite).toBe(false);
  });
});
