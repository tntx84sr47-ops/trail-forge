import { describe, it, expect } from 'vitest';
import { AutoQuality, DrawGovernor, profileFor, stepDown, stepUp } from '../client/src/render/quality.ts';

const run = (a: AutoQuality, q: 'low' | 'medium' | 'high', from: number, to: number, ms: number) => {
  let out: string | null = null;
  for (let t = from; t <= to; t += ms) {
    const r = a.frame(t, ms, q);
    if (r) out = out ?? r;
  }
  return out;
};

describe('G1 quality profiles', () => {
  it('each tier cuts what it should', () => {
    const lo = profileFor('low', { software: false, saver: false, dpr: 3 });
    const md = profileFor('medium', { software: false, saver: false, dpr: 3 });
    const hi = profileFor('high', { software: false, saver: false, dpr: 3 });
    const ul = profileFor('ultra', { software: false, saver: false, dpr: 3 });
    expect([lo.shadows, md.shadows, hi.shadows, ul.shadows]).toEqual([false, true, true, true]);
    expect([lo.pixelRatio, md.pixelRatio, hi.pixelRatio, ul.pixelRatio]).toEqual([1, 1.5, 2, 2] /* LEAD perf 2026-12-07: high 2.5→2, medium 1.75→1.5 */);
    expect([lo.grassFade, md.grassFade, hi.grassFade, ul.grassFade]).toEqual([38, 60, 95, 150]);
    expect([lo.treeNear, md.treeNear, hi.treeNear, ul.treeNear]).toEqual([Infinity, 80, 130, 210]);
    expect([lo.trample, md.trample, hi.trample]).toEqual([false, true, true]);
    expect([lo.water, md.water, hi.water]).toEqual([0, 1, 2]);
    expect([lo.impostors, md.impostors, hi.impostors]).toEqual([false, true, true]);
    expect([lo.bloom, md.bloom, hi.bloom, ul.bloom]).toEqual([false, false, true, true]);
    expect([lo.atmosphere, md.atmosphere, hi.atmosphere]).toEqual([false, true, true]);
    expect(ul.contactShadow).toBe(true);
  });

  it('battery saver and software GL drop to the cheap path whatever the tier', () => {
    const saver = profileFor('high', { software: false, saver: true, dpr: 3 });
    expect(saver.shadows).toBe(false);
    expect(saver.pixelRatio).toBe(1);
    expect(saver.water).toBe(0);
    expect(saver.bloom).toBe(false);
    expect(saver.impostors).toBe(false);
    expect(saver.grassDensity).toBeLessThan(1);
    expect(saver.trample).toBe(false);
    const sw = profileFor('high', { software: true, saver: false });
    expect(sw.shadows).toBe(false);
    expect(sw.pixelRatio).toBe(1);
  });

  it('steps are clamped', () => {
    expect(stepDown('low')).toBe('low');
    expect(stepUp('ultra')).toBe('ultra');
    expect(stepUp('high')).toBe('ultra');
    expect(stepDown('high')).toBe('medium');
    expect(stepDown('ultra')).toBe('high');
  });
});

describe('G1 auto quality', () => {
  it('goes one tier down after a full 5 s window averaging > 20 ms', () => {
    const a = new AutoQuality();
    expect(run(a, 'high', 0, 4900, 25)).toBeNull();
    expect(a.frame(5100, 25, 'high')).toBe('medium');
  });

  it('does not react to a short hitch inside an otherwise smooth window', () => {
    const a = new AutoQuality();
    let r: string | null = null;
    for (let t = 0; t <= 5200; t += 16) r = r ?? a.frame(t, t === 2000 ? 200 : 16, 'high');
    expect(r).toBeNull();
  });

  // LEAD 2026-12-07 (owner: "the game jerks"): up only after clearly fast frames (< 12 ms), at most every 5 min
  it('goes up at most once per 5 minutes and only after clearly fast windows', () => {
    const a = new AutoQuality();
    const ups: number[] = [];
    let q: Parameters<typeof a.frame>[2] = 'low';
    for (let t = 0; t <= 700_000; t += 10) {
      const r = a.frame(t, 10, q);
      if (r) {
        ups.push(t);
        q = r;
      }
    }
    expect(q).toBe('high');
    expect(ups.length).toBe(2);
    expect(ups[1]! - ups[0]!).toBeGreaterThanOrEqual(300_000);
    // 16 ms frames (60 fps, fine but not clearly fast) never trigger a step up
    const b = new AutoQuality();
    let q2: Parameters<typeof b.frame>[2] = 'low';
    for (let t = 0; t <= 700_000; t += 16) { const r = b.frame(t, 16, q2); if (r) q2 = r; }
    expect(q2).toBe('low');
  });

  it('a tier that was too slow is not tried again this session (no down/up ping-pong)', () => {
    const a = new AutoQuality();
    let q: Parameters<typeof a.frame>[2] = 'high';
    let t = 0;
    for (; t <= 6_000; t += 25) { const r = a.frame(t, 25, q); if (r) q = r; }
    expect(q).toBe('medium');
    for (; t <= 1_500_000; t += 10) { const r = a.frame(t, 10, q); if (r) q = r; }
    expect(q).toBe('medium');
  });

  it('switches shadows off after 0.6 s over 146 calls, thins fauna over 150 without shadows and restores slowly', () => {
    const g = new DrawGovernor();
    expect(g.update(100, 160, { shadowsOn: true, composer: false, pressure: 0 }).shadowsOff).toBe(false);
    expect(g.update(800, 160, { shadowsOn: true, composer: false, pressure: 0 }).shadowsOff).toBe(true);
    expect(g.shadowGoverned).toBe(true);
    let p = 0;
    p = g.update(1000, 155, { shadowsOn: false, composer: false, pressure: p }).pressure;
    p = g.update(1900, 155, { shadowsOn: false, composer: false, pressure: p }).pressure;
    expect(p).toBe(1);
    p = g.update(2000, 100, { shadowsOn: false, composer: false, pressure: p }).pressure;
    p = g.update(8100, 100, { shadowsOn: false, composer: false, pressure: p }).pressure;
    expect(p).toBe(0);
    g.resetShadows();
    expect(g.shadowGoverned).toBe(false);
  });

  it('is idle while the desktop composer renders', () => {
    const g = new DrawGovernor();
    const r = g.update(5000, 400, { shadowsOn: true, composer: true, pressure: 0 });
    expect(r).toEqual({ shadowsOff: false, pressure: 0 });
  });
});

import { windAt } from '../client/src/render/wind-model.ts';

describe('G1 stage 3: unified wind', () => {
  it('is deterministic and bounded', () => {
    for (let t = 0; t < 600; t += 7.3) {
      const a = windAt(t, 0.5, 'clear');
      expect(windAt(t, 0.5, 'clear')).toEqual(a);
      expect(a.strength).toBeGreaterThanOrEqual(0);
      expect(a.strength).toBeLessThanOrEqual(1);
      expect(a.gust).toBeGreaterThanOrEqual(0);
      expect(a.gust).toBeLessThanOrEqual(1);
    }
  });
  it('storms blow harder than clear weather', () => {
    expect(windAt(10, 0.3, 'storm').strength).toBeGreaterThan(windAt(10, 0.3, 'clear').strength);
  });
});

import { timeGrade } from '../client/src/render/grade-model.ts';

describe('G1 stage 4: time of day grade', () => {
  it('night is lifted, noon is neutral, golden hour is warm', () => {
    const night = timeGrade(0.02, 'clear');
    const noon = timeGrade(0.5, 'clear');
    const dusk = timeGrade(0.7, 'clear');
    expect(night.night).toBeGreaterThan(0.95);
    expect(night.exposure).toBeGreaterThan(1.25);
    expect(noon.night).toBeLessThan(0.01);
    expect(noon.exposure).toBeCloseTo(1, 3);
    expect(dusk.gold).toBeGreaterThan(0.3);
    expect(timeGrade(0.28, 'clear').dawn).toBeGreaterThan(0);
    expect(timeGrade(0.7, 'clear').dawn).toBe(0);
  });
  it('overcast weather adds gloom', () => {
    expect(timeGrade(0.5, 'storm').gloom).toBe(1);
    expect(timeGrade(0.5, 'rain').gloom).toBeGreaterThan(timeGrade(0.5, 'fog').gloom);
  });
});

import { lightningEnvelope } from '../client/src/render/lightning-model.ts';

describe('G1 stage 5: lightning', () => {
  it('flashes hard, flickers, pulses again and dies out', () => {
    expect(lightningEnvelope(-1)).toBe(0);
    expect(lightningEnvelope(0.02)).toBe(1);
    expect(lightningEnvelope(0.1)).toBeLessThan(0.3);
    expect(lightningEnvelope(0.15)).toBeGreaterThan(0.6);
    expect(lightningEnvelope(0.4)).toBeLessThan(lightningEnvelope(0.25));
    expect(lightningEnvelope(0.7)).toBe(0);
  });
});
