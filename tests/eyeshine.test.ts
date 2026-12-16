import { describe, expect, it } from 'vitest';
import { EYE, EYESHINE, darkness, eyeHalfGap, eyeshine } from '../shared/combat/eyeshine-model.ts';

const MOBS = (await import('../data/mobs.json', { with: { type: 'json' } })).default as unknown as { mobs: { id: string }[] };

describe('EYESHINE', () => {
  it('only animals with a tapetum shine: no people, birds or spirits', () => {
    for (const id of ['artel_scout', 'artel_thug', 'artel_archer', 'artel_arsonist', 'artel_drover', 'boss_captain_soot', 'touched_raven', 'mist_wisp', 'murk_slug', 'murk_swarm', 'light_eater', 'murk_guardian'])
      expect(EYESHINE[id], id).toBeUndefined();
    const ids = new Set(MOBS.mobs.map((m) => m.id));
    for (const id of Object.keys(EYESHINE)) if (!id.startsWith('boss_')) expect(ids.has(id), id).toBe(true);
  });

  it('dark at night, none at noon, ramps at dusk and dawn', () => {
    expect(darkness(0.9)).toBe(1);
    expect(darkness(0.1)).toBe(1);
    expect(darkness(0.5)).toBe(0);
    expect(darkness(0.23)).toBeGreaterThan(0);
    expect(darkness(0.23)).toBeLessThan(1);
    expect(darkness(0.77)).toBeGreaterThan(0);
  });

  it('bright when near and looking at you; none when it looks away, too far or by day', () => {
    expect(eyeshine('touched_wolf', 10, 1, 1)).toBeCloseTo(1);
    expect(eyeshine('touched_wolf', 10, 0.2, 1)).toBe(0);
    expect(eyeshine('touched_wolf', 10, -1, 1)).toBe(0);
    expect(eyeshine('touched_wolf', EYE.reach + 1, 1, 1)).toBe(0);
    expect(eyeshine('touched_wolf', 10, 1, 0)).toBe(0);
    expect(eyeshine('artel_thug', 10, 1, 1)).toBe(0);
    expect(eyeshine('touched_wolf', 20, 1, 1)).toBeLessThan(eyeshine('touched_wolf', 10, 1, 1));
    expect(eyeshine('touched_wolf', 20, 1, 1, true)).toBe(0); // rain swallows the light
    expect(eyeshine('touched_boar', 10, 1, 1)).toBeLessThan(eyeshine('touched_wolf', 10, 1, 1)); // boar: faint
  });

  it('eye gap grows with the head height, within sane limits', () => {
    expect(eyeHalfGap(0.1)).toBe(0.025);
    expect(eyeHalfGap(0.8)).toBeCloseTo(0.06);
    expect(eyeHalfGap(5)).toBe(0.16);
  });
});

describe('NIGHT-EYES', async () => {
  const { BLINK, SPIDER, blinkOpen, hash01, seedOf, spiderSparkles } = await import('../shared/combat/eyeshine-model.ts');

  it('a creature blinks briefly every few seconds, each on its own rhythm', () => {
    const s1 = seedOf('m12');
    const s2 = seedOf('m13');
    expect(s1).not.toBe(s2);
    let shut = 0;
    let blinks = 0;
    let prev = 1;
    let same = 0;
    const N = 60000;
    for (let k = 0; k < N; k++) {
      const t = k * 0.01; // 600 s
      const o = blinkOpen(s1, t);
      expect(o).toBeGreaterThanOrEqual(0);
      expect(o).toBeLessThanOrEqual(1);
      if (o < 0.5) shut++;
      if (o < 0.5 && prev >= 0.5) blinks++;
      if ((o < 0.5) === (blinkOpen(s2, t) < 0.5)) same++;
      prev = o;
    }
    expect(blinks).toBeGreaterThan(600 / BLINK.max - 5);
    expect(blinks).toBeLessThan(600 / BLINK.min + 5);
    expect(shut / N).toBeLessThan(0.05); // eyes open > 95 % of the time
    expect(same / N).toBeLessThan(1); // not in step
    expect(blinkOpen(s1, 123.45)).toBe(blinkOpen(s1, 123.45));
    expect(shut / N).toBeGreaterThan(0.015); // but long enough to see
  });

  it('wolf-spider sparkles: only at night, in front of the camera, near the hero, capped, stable per place', () => {
    const out: { x: number; z: number; a: number }[] = [];
    expect(spiderSparkles(10, 10, 10, 15, 0, -1, 0, false, 3, out)).toHaveLength(0);
    let total = 0;
    for (let t = 0; t < 10; t += 0.5) {
      const s = spiderSparkles(10, 10, 10, 15, 0, -1, 1, false, t, out);
      expect(s.length).toBeLessThanOrEqual(SPIDER.max);
      for (const p of s) {
        expect(p.z).toBeLessThan(15); // ahead of the camera (it looks toward -z)
        expect(Math.hypot(p.x - 10, p.z - 10)).toBeLessThanOrEqual(SPIDER.reach);
        expect(p.a).toBeGreaterThan(0);
        expect(p.a).toBeLessThanOrEqual(1);
      }
      total += s.length;
    }
    expect(total / 20).toBeGreaterThan(3); // a handful glint at any moment
    const a = spiderSparkles(10, 10, 10, 15, 0, -1, 1, false, 4.2, []).map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`);
    const b = spiderSparkles(10.3, 10, 10.3, 15, 0, -1, 1, false, 4.2, []).map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`);
    expect(a.filter((k) => b.includes(k)).length).toBeGreaterThan(0); // spiders sit still as you step
    const rain = spiderSparkles(10, 10, 10, 15, 0, -1, 1, true, 4.2, []);
    const dry = spiderSparkles(10, 10, 10, 15, 0, -1, 1, false, 4.2, []);
    expect(rain.reduce((s, p) => s + p.a, 0)).toBeLessThan(dry.reduce((s, p) => s + p.a, 0));
    expect(hash01(3, 4)).toBe(hash01(3, 4));
  });
});
