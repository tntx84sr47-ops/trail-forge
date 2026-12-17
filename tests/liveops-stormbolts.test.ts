import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BOLT, boltLight, boltSpot, groundBolt, isSpider, spiderBolt, stormboltsOff } from '../client/src/render/stormbolts-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-STORMBOLTS', () => {
  it('drawn on the strike bearing, never next to the family; spiders farther out', () => {
    const s = boltSpot(0, 0, 25, 0); // the game strikes 25–80 m away
    expect(s.z).toBeCloseTo(0);
    expect(s.x).toBeGreaterThan(0);
    expect(s.d).toBe(BOLT.minDist);
    expect(boltSpot(0, 0, 0, 80).d).toBe(240);
    expect(boltSpot(0, 0, 0, 500).d).toBe(BOLT.maxDist);
    expect(boltSpot(0, 0, 0, 80, BOLT.spiderFar).d).toBe(480);
    expect(boltSpot(5, 5, 5, 5).d).toBe(BOLT.minDist); // degenerate: still somewhere sane
  });

  it('B1 a ground bolt: a connected main channel from the cloud base to the ground, branches that stay in the air', () => {
    for (let seed = 1; seed < 40; seed++) {
      const segs = groundBolt(seed, 100, -50, 4);
      expect(groundBolt(seed, 100, -50, 4)).toEqual(segs);
      expect(segs.length).toBeLessThanOrEqual(BOLT.maxSegs);
      const main = segs.filter((q) => q.main);
      for (let i = 0; i + 1 < main.length; i++) expect(main[i]!.b).toEqual(main[i + 1]!.a);
      const top = main[0]!.a, foot = main[main.length - 1]!.b;
      expect(top[1] - 4).toBeGreaterThanOrEqual(BOLT.baseMin);
      expect(top[1] - 4).toBeLessThanOrEqual(BOLT.baseMax);
      expect(foot).toEqual([100, 4, -50]);
      const branches = segs.filter((q) => !q.main);
      expect(branches.length).toBeGreaterThan(5);
      for (const q of branches) expect(q.w).toBeLessThan(BOLT.width);
    }
  });

  it('B2 spiders stay high in the air; about BOLT.spider of strikes are spiders', () => {
    const segs = spiderBolt(9, 0, 0, 10);
    for (const q of segs) {
      expect(q.a[1]).toBeGreaterThan(10 + BOLT.baseMin - 40);
      expect(q.b[1]).toBeGreaterThan(10 + BOLT.baseMin - 40);
    }
    let n = 0;
    for (let s = 0; s < 2000; s++) if (isSpider(s * 7919)) n++;
    expect(n / 2000).toBeGreaterThan(BOLT.spider - 0.06);
    expect(n / 2000).toBeLessThan(BOLT.spider + 0.06);
  });

  it('light: the first stroke lights the branches, restrikes the main channel only, then an afterimage', () => {
    expect(boltLight(-0.1)).toEqual([0, 0, 0]);
    expect(boltLight(0.03)[0]).toBe(1);
    expect(boltLight(0.03)[1]).toBe(1);
    expect(boltLight(0.1)[0]).toBeLessThan(0.3); // the flicker gap
    expect(boltLight(0.18)[0]).toBeGreaterThan(0.7); // the restrike
    expect(boltLight(0.18)[1]).toBe(0);
    expect(boltLight(0.7)[2]).toBeGreaterThan(0);
    expect(boltLight(2)).toEqual([0, 0, 0]);
  });

  it('?stormbolts=0, budget and wiring: 1 draw, 0 lights, 3 marked hooks, driven by the existing lightning event', () => {
    expect(stormboltsOff('?stormbolts=0')).toBe(true);
    expect(stormboltsOff('?a=1&stormbolts=0')).toBe(true);
    expect(stormboltsOff('?stormbolts=1')).toBe(false);
    const src = read('render/stormbolts.ts');
    expect(src).not.toMatch(/new THREE\.\w*Light\(/);
    expect((src.match(/new THREE\.(Mesh|Points|InstancedMesh)\(/g) ?? []).length).toBe(1);
    expect(src).not.toMatch(/\b(half|input|output|filter|sample)\b\s*=/);
    expect(src).toContain("ev.name !== 'lightning'");
    const hooks = read('main.ts').split('\n').filter((l) => /GFX-STORMBOLTS/.test(l));
    expect(hooks.length).toBe(3);
    for (const l of hooks) expect(l).toMatch(/\/\/ ==== LIVEOPS ==== GFX-STORMBOLTS/);
  });
});
