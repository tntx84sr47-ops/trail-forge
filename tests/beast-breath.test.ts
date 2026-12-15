import { describe, expect, it } from 'vitest';
import { BREATH, MUZZLE, WET, WetCoat, bossMuzzle, breathEvery, breathPuff, breathes, coldness, muzzleOf } from '../shared/combat/beast-breath';
import { KINDS } from '../client/src/fx/particle-plan';
import mobs from '../data/mobs.json';

describe('BEAST-BREATH coldness', () => {
  it('a warm day far under the snowline: no breath', () => {
    expect(coldness(200, 0, 'clear')).toBe(0);
    expect(breathes(coldness(200, 0, 'clear'))).toBe(false);
    expect(breathes(coldness(200, 0, 'rain'))).toBe(false); // rain alone is not cold
  });
  it('near and above the snowline: breath; colder the higher', () => {
    expect(breathes(coldness(10, 0, 'clear'))).toBe(true);
    expect(coldness(-5, 0, 'clear')).toBe(1);
    expect(coldness(20, 0, 'clear')).toBeGreaterThan(coldness(50, 0, 'clear'));
  });
  it('a frosty night or dawn shows breath anywhere; fog and storm add to it', () => {
    expect(breathes(coldness(500, 1, 'clear'))).toBe(true);
    expect(breathes(coldness(500, 0.5, 'clear'))).toBe(false);
    expect(breathes(coldness(500, 0.5, 'storm'))).toBe(true);
    expect(coldness(500, 1, 'fog')).toBeGreaterThan(coldness(500, 1, 'clear'));
  });
});

describe('BEAST-BREATH rhythm and puff', () => {
  it('pants faster with effort', () => {
    expect(breathEvery(0)).toBe(BREATH.restS);
    expect(breathEvery(1)).toBeCloseTo(BREATH.pantS);
    expect(breathEvery(0.5)).toBeLessThan(breathEvery(0.1));
  });
  it('bigger and colder = bigger cloud, always at least one particle', () => {
    expect(breathPuff(1, 2).n).toBeGreaterThan(breathPuff(0.5, 1).n);
    expect(breathPuff(1, 2).scale).toBeGreaterThan(breathPuff(1, 1).scale);
    expect(breathPuff(BREATH.showFrom, 0.1).n).toBeGreaterThanOrEqual(1);
  });
  it('muzzles exist only for real mob ids; a boss muzzle sits high and forward', () => {
    const ids = new Set((mobs as unknown as { mobs: { id: string }[] }).mobs.map((m) => m.id));
    for (const id of Object.keys(MUZZLE)) expect(ids.has(id)).toBe(true);
    expect(muzzleOf('mist_wisp')).toBeNull();
    const b = bossMuzzle(6);
    expect(b.up).toBeGreaterThan(4);
    expect(b.fwd).toBeGreaterThan(1);
  });
  it('the breath particle kind exists in the pool, appended after the others', () => {
    expect(KINDS as readonly string[]).toContain('breath');
    expect(KINDS.indexOf('breath')).toBeGreaterThan(KINDS.indexOf('rope'));
  });
});

describe('BEAST-BREATH wet coat', () => {
  it('no shake and no drip for a dry creature', () => {
    const c = new WetCoat();
    for (let i = 0; i < 50; i++) expect(c.step(false, 0.1)).toMatchObject({ shake: false, drip: false, wet: 0 });
  });
  it('one shake on the bank, then drips that thin out and stop after dripS', () => {
    const c = new WetCoat();
    c.step(true, 0.1);
    c.step(true, 0.1);
    const out = c.step(false, 0.1);
    expect(out.shake).toBe(true);
    let shakes = 0, early = 0, late = 0;
    for (let t = 0; t < WET.dripS + 2; t += 0.05) {
      const r = c.step(false, 0.05);
      if (r.shake) shakes++;
      if (r.drip) (t < WET.dripS / 3 ? early++ : t > (2 * WET.dripS) / 3 ? late++ : 0);
    }
    expect(shakes).toBe(0);
    expect(early).toBeGreaterThan(late);
    expect(c.step(false, 0.05)).toMatchObject({ drip: false, wet: 0 });
  });
});
