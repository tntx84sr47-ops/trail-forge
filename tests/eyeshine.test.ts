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
