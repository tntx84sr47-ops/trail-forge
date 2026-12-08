// S-a135b8e: Family — a staggered creature shows a calm dizzy wobble (client/src/combat/dizzy-pose.ts, pure).
import { describe, it, expect } from 'vitest';
import { DIZZY_IN, DIZZY_LEAN, DIZZY_ROLL, DizzyClock, dizzyPose } from '../client/src/combat/dizzy-pose.ts';
import { readFileSync } from 'node:fs';

describe('S-a135b8e dizzy wobble', () => {
  it('eases in from zero, then circles slowly within small bounds (no sharp shake)', () => {
    const p0 = dizzyPose(0);
    expect(Math.abs(p0.roll) + Math.abs(p0.lean) + Math.abs(p0.yawOff) + Math.abs(p0.dy)).toBe(0);
    let maxStep = 0;
    let prev = dizzyPose(DIZZY_IN);
    const seen = { rollPos: false, rollNeg: false };
    for (let t = DIZZY_IN; t < 3; t += 1 / 60) {
      const p = dizzyPose(t);
      expect(Math.abs(p.roll)).toBeLessThanOrEqual(DIZZY_ROLL + 1e-9);
      expect(Math.abs(p.lean)).toBeLessThanOrEqual(DIZZY_LEAN + 1e-9);
      if (p.roll > 0.1) seen.rollPos = true;
      if (p.roll < -0.1) seen.rollNeg = true;
      maxStep = Math.max(maxStep, Math.abs(p.roll - prev.roll));
      prev = p;
    }
    expect(seen.rollPos && seen.rollNeg).toBe(true); // it really sways both ways
    expect(maxStep).toBeLessThan(0.02); // smooth at 60 fps: a wobble, not a jolt
  });

  it('the clock counts seconds while staggered, resets when it ends, forgets creatures that are gone', () => {
    const c = new DizzyClock();
    expect(c.tick('b', false, 0.1)).toBe(-1);
    const s0 = c.stats.started;
    expect(c.tick('b', true, 0.1)).toBeCloseTo(0.1);
    expect(c.tick('b', true, 0.1)).toBeCloseTo(0.2);
    expect(c.stats.started).toBe(s0 + 1);
    c.sweep(new Set(['b']));
    expect(c.stats.active).toBe(1);
    expect(c.tick('b', false, 0.1)).toBe(-1);
    expect(c.tick('b', true, 0.1)).toBeCloseTo(0.1); // a new stagger starts from 0
    c.sweep(new Set());
    expect(c.stats.active).toBe(0);
  });

  it('MobRender uses it only in a gentle world (Hardcore keeps the shake)', () => {
    const src = readFileSync('client/src/combat/mob-render.ts', 'utf8');
    expect(src).toMatch(/this\.dizzy\.tick\(m\.uid, m\.mode === 'stagger' && gentle\(state\), dt\)/);
  });
});

describe('S-581f045 dizzy boss', () => {
  it('BossRender uses its own clock, only for a gentle stagger, with bigger stars', async () => {
    const { DizzyClock, bossDizzyStats, dizzyStats } = await import('../client/src/combat/dizzy-pose.ts');
    const c = new DizzyClock(bossDizzyStats);
    const m0 = dizzyStats.started;
    c.tick('boss1', true, 0.1);
    expect(bossDizzyStats.started).toBeGreaterThan(0);
    expect(dizzyStats.started).toBe(m0); // the mob counter is separate
    const src = readFileSync('client/src/combat/boss-render.ts', 'utf8');
    expect(src).toMatch(/this\.dizzy\.tick\(b\.uid, b\.mode === 'stagger' && bodyMode === 'stagger' && gentle\(state\), dt\)/);
    expect(src).toMatch(/update\(b\.uid, v\.group, dz, Math\.max\(1, size \* 1\.6\), bdef\?\.height \?\? 3, this\.dizzyHits\.spell\(b\.uid\)\)/); // + S-a94c516 hit stars
  });
});
