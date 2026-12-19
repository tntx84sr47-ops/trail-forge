import { describe, expect, it } from 'vitest';
import { WASH_RAIN_S, WASH_WATER_S, WEAR_OFF_S, WORK_DIRT, WorkGrime, washFrom, workGrimeOn } from '../client/src/actors/work-grime-model.ts';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync(new URL(`../client/src/${f}`, import.meta.url), 'utf8');

describe('GFX-64 tools get dirty from the work', () => {
  it('each hit dirties the tool that made it with what it worked; no stain from a carcass', () => {
    const g = new WorkGrime();
    expect(g.hit('A', 'axe', 'tree')).toBe(true);
    expect(g.of('A', 'axe')).toEqual({ k: WORK_DIRT.tree!.per, color: WORK_DIRT.tree!.color });
    for (let i = 0; i < 20; i++) g.hit('A', 'axe', 'tree');
    expect(g.of('A', 'axe')!.k).toBe(1);
    expect(g.hit('A', 'knife', 'carcass')).toBe(false);
    expect(g.of('A', 'knife')).toBeNull();
    expect(g.hit('A', null, 'tree')).toBe(false); // bare hands
    expect(g.of('B', 'axe')).toBeNull(); // per person
    expect(g.hits).toBe(21);
  });

  it('a new kind of work blends in by how much it adds', () => {
    const g = new WorkGrime();
    g.hit('A', 'pick', 'tree');
    g.hit('A', 'pick', 'stone');
    const d = g.of('A', 'pick')!;
    expect(d.color).not.toBe(WORK_DIRT.tree!.color);
    expect(d.color).not.toBe(WORK_DIRT.stone!.color);
    const r = (d.color >> 16) & 255;
    expect(r).toBeGreaterThan((WORK_DIRT.tree!.color >> 16) & 255);
    expect(r).toBeLessThan((WORK_DIRT.stone!.color >> 16) & 255);
  });

  it('water washes in seconds, rain in about a minute, by itself only slowly; clean tools are forgotten', () => {
    const run = (w: { raining: boolean; inWater: boolean }, s: number) => {
      const g = new WorkGrime();
      for (let i = 0; i < 10; i++) g.hit('A', 'axe', 'tree');
      for (let t = 0; t < s; t += 0.5) g.step('A', 0.5, w);
      return g;
    };
    expect(run({ raining: false, inWater: true }, WASH_WATER_S + 0.5).of('A', 'axe')).toBeNull();
    expect(run({ raining: true, inWater: false }, WASH_RAIN_S * 0.5).of('A', 'axe')!.k).toBeGreaterThan(0.4);
    expect(run({ raining: true, inWater: false }, WASH_RAIN_S + 1).of('A', 'axe')).toBeNull();
    expect(run({ raining: false, inWater: false }, 120).of('A', 'axe')!.k).toBeGreaterThan(1 - 130 / WEAR_OFF_S);
    const g = new WorkGrime();
    g.hit('A', 'axe', 'tree');
    g.step('A', 60, { raining: true, inWater: false }); // a frame hitch counts as 1 s at most
    expect(g.of('A', 'axe')!.k).toBeCloseTo(0.1 - 1 / WASH_RAIN_S - 1 / WEAR_OFF_S, 5);
  });

  it('key is quantised and empty when clean; rain under a roof and snow do not wash', () => {
    const g = new WorkGrime();
    expect(g.key('A', 'axe')).toBe('');
    g.hit('A', 'axe', 'stone');
    expect(g.key('A', 'axe')).toBe('');
    g.hit('A', 'axe', 'stone');
    expect(g.key('A', 'axe')).toMatch(/^w1[0-9a-f]+$/);
    expect(washFrom({ weather: 'rain', inWater: false, swimming: false }, false)).toEqual({ raining: true, inWater: false });
    expect(washFrom({ weather: 'storm', inWater: false, swimming: false }, true).raining).toBe(false);
    expect(washFrom({ weather: 'storm', inWater: false, swimming: false, snowShare: 1 }, false).raining).toBe(false);
    expect(washFrom({ weather: 'clear', inWater: false, swimming: true }, false).inWater).toBe(true);
    expect(workGrimeOn('?workgrime=0')).toBe(false);
    expect(workGrimeOn('')).toBe(true);
  });

  it('wired: gather hits route to it, hero and members wash it, held / remote / stowed tools key and tint it', () => {
    expect(src('fx/item-moment.ts')).toMatch(/ev\.type === 'gatherHit'[\s\S]*workGrime\.hit\(pid, memberTool\(memberView\(st, pid\)\)/);
    expect(src('actors/gear-wear.ts')).toContain('workGrime.step(state.activeId, dt, washFrom(input, this.sheltered))');
    expect(src('net/remote-held.ts')).toContain('workGrime.step(id, dt, washFrom(input, spot.sheltered))');
    expect(src('actors/held-look.ts')).toContain('workPart(state.activeId, tool)');
    expect(src('actors/held-look.ts')).toMatch(/look\.work\.color, look\.work\.k \* 0\.75/);
    expect(src('actors/held-look.ts')).toContain('mat.metalness *= 1 - 0.6 * look.work.k');
    expect(src('net/remote-held.ts')).toContain('wp.key');
    expect(src('actors/stowed-kit.ts')).toContain('workPart(id, tool)');
  });
});
