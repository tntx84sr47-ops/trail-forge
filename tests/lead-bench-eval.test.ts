/* LEAD PERF-AUTO: the verdict and the trend of a bench report (scripts/bench-eval.mjs), used by `npm run bench:mac`. */
import { describe, it, expect } from 'vitest';
// @ts-expect-error plain ESM script without types
import { TARGETS, evaluate, formatVerdict, trend } from '../scripts/bench-eval.mjs';

const pt = (name: string, meanMs: number, o: Record<string, number> = {}) => ({ name, frames: 1000, calls: 120, triangles: 300000, meanMs, p95Ms: meanMs * 1.3, low1Fps: 45, worstMs: 30, slow33: 5, fpsFirst: 58, fpsLast: 56, pixelRatio: 2, ...o });
const rep = (points: unknown[]) => ({ done: true, tiers: [{ tier: 'high', points }] });

describe('bench verdict', () => {
  it('passes a healthy run', () => {
    const v = evaluate(rep([pt('camp', 16.0), pt('forest', 16.5)]));
    expect(v.ok).toBe(true);
    expect(v.rows.map((r: { fps: number }) => r.fps)).toEqual([62.5, 60.6]);
  });
  it('fails on mean FPS, 1% low, hitches and a falling tail, naming each reason', () => {
    const v = evaluate(rep([pt('village', 22, { low1Fps: 30, slow33: 60, fpsFirst: 56, fpsLast: 41 })]));
    expect(v.ok).toBe(false);
    const f = v.rows[0].fails.join(' | ');
    expect(f).toContain('mean 45.5 < 55');
    expect(f).toContain('1% low 30 < 40');
    expect(f).toContain('frames > 33 ms');
    expect(f).toContain('last third fell to 73%');
  });
  it('an empty or broken report is NO DATA, never a pass', () => {
    for (const r of [null, {}, { tiers: [] }, { tiers: [{ tier: 'high', points: [] }] }]) {
      const v = evaluate(r);
      expect(v.ok).toBe(false);
      expect(v.empty).toBe(true);
      expect(formatVerdict(v)).toContain('NO DATA');
    }
  });
  it('an old report without the matched fields is judged on what it has', () => {
    const v = evaluate(rep([{ name: 'camp', frames: 500, calls: 90, triangles: 1, meanMs: 15, p95Ms: 20 }]));
    expect(v.ok).toBe(true);
    expect(v.rows[0].low1).toBeNull();
    expect(v.rows[0].tail).toBeNull();
  });
  it('targets are the HOWTO ones', () => {
    expect(TARGETS).toMatchObject({ meanFps: 55, low1Fps: 40 });
  });
});

describe('bench trend', () => {
  it('better / worse / same beyond +-5 % FPS, new scenes marked new', () => {
    const prev = evaluate(rep([pt('camp', 20), pt('forest', 16), pt('village', 16)])).rows;
    const cur = evaluate(rep([pt('camp', 16), pt('forest', 20), pt('village', 16.1), pt('lake', 16)])).rows;
    const t = trend(prev, cur) as { scene: string; status: string; dFps: number | null }[];
    const by = Object.fromEntries(t.map((x) => [x.scene, x]));
    expect(by.camp!.status).toBe('better');
    expect(by.forest!.status).toBe('worse');
    expect(by.village!.status).toBe('same');
    expect(by.lake!.status).toBe('new');
    expect(by.camp!.dFps).toBe(12.5);
  });
  it('no previous run: everything is new', () => {
    const cur = evaluate(rep([pt('camp', 16)])).rows;
    expect(trend(undefined, cur)[0].status).toBe('new');
  });
  it('the printed table shows verdict and change', () => {
    const prev = evaluate(rep([pt('camp', 20)])).rows;
    const v = evaluate(rep([pt('camp', 16)]));
    const s = formatVerdict(v, trend(prev, v.rows));
    expect(s).toContain('PASS');
    expect(s).toContain('better (+12.5 FPS)');
    expect(s).toContain('ALL SCENES PASS');
  });
});
