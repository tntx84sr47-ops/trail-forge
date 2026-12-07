/**
 * ITEMS IP1 — workshop catalog (data/production.json) on the E08 job engine:
 *  - sawmill everywhere; tannery / ropewalk / weaver / kiln only in the villages the catalog names (deterministic);
 *    a workshop that is not in a village is refused (bad), nothing moves;
 *  - each workshop turns its real inputs into its output exactly once (hide → leather, fiber → rope / cloth,
 *    wood → charcoal), wages go to the village, crews come from that village's professions;
 *  - conservation: inputs reserved = consumed + refunded on cancel; save → load mid-job finishes the same.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { crews, ensureProd, jobView, SITE_KINDS, siteInfo, sitesOf, tickJobs, wageFor } from '../shared/production.ts';
import { RECIPES } from '../shared/data.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(v: string, save?: string): RoomSim {
  const r = new RoomSim({ seed: 12, ...(save ? { save } : {}) });
  r.join('dad', { profile: 'adult', char: 'hero' });
  if (save) return r;
  const s = r.game.state;
  s.familyMode = true;
  const vil = s.villages.find((x) => x.id === v)!;
  r.place('dad', vil.center.x, vil.center.z);
  acc(s, 'dad').coins = 1000;
  for (const [id, n] of [['hide', 60], ['fiber', 120], ['wood', 120]] as const) addItem(acc(s, 'dad').inventory, id as never, n);
  return r;
}
const work = (s: GameState, sec: number, step = 10) => {
  for (let t = 0; t < sec; t += step) {
    s.simTime += Math.min(step, sec - t);
    tickJobs(s, { events: [] });
  }
};
let n = 0;
const start = (r: RoomSim, site: string, units: number) => r.command('dad', { type: 'jobStart', site, units, txId: `ip${n++}` } as never);
const q = (s: GameState, id: string) => itemQty(acc(s, 'dad').inventory, id as never);

describe('IP1 workshop catalog', () => {
  it('the catalog: five workshops, real recipes, placement by village', () => {
    expect(Object.keys(SITE_KINDS).sort()).toEqual(expect.arrayContaining(['kiln', 'ropewalk', 'sawmill', 'tannery', 'weaver']));
    for (const [k, spec] of Object.entries(SITE_KINDS)) {
      expect(RECIPES.some((r) => r.id === spec.recipe), k).toBe(true);
      expect(spec.slots).toBeGreaterThan(0);
      expect(spec.crew.length).toBeGreaterThan(0);
    }
    const r = room('forest');
    const s = r.game.state;
    const sites = sitesOf(s);
    for (const v of s.villages) expect(sites).toContain(`sawmill:${v.id}`);
    expect(sites).toContain('tannery:forest');
    expect(sites).toContain('kiln:ridge');
    expect(sites).toContain('weaver:meadow');
    expect(sites).toContain('ropewalk:lakeside');
    expect(sites).not.toContain('tannery:meadow');
    expect(siteInfo(s, 'weaver:forest')).toBeNull();
    // a workshop that is not there: refused, nothing moves
    const f0 = q(s, 'fiber');
    expect(start(r, 'weaver:forest', 2).ok).toBe(false);
    expect(q(s, 'fiber')).toBe(f0);
  });

  for (const [site, v, input, perUnit, output, outPer] of [
    ['tannery:forest', 'forest', 'hide', 2, 'leather', 1],
    ['kiln:forest', 'forest', 'wood', 2, 'charcoal', 2],
    ['ropewalk:lakeside', 'lakeside', 'fiber', 3, 'rope', 1],
    ['weaver:meadow', 'meadow', 'fiber', 4, 'cloth', 1],
  ] as const) {
    it(`${site}: ${input} → ${output} exactly once, wage to the village, crew from its professions`, () => {
      const r = room(v);
      const s = r.game.state;
      const spec = SITE_KINDS[site.split(':')[0]!]!;
      const vil = s.villages.find((x) => x.id === v)!;
      const i0 = q(s, input);
      const c0 = acc(s, 'dad').coins;
      const units = 10;
      expect(start(r, site, units)).toMatchObject({ ok: true });
      expect(q(s, input)).toBe(i0 - perUnit * units);
      expect(acc(s, 'dad').coins).toBe(c0 - wageFor(spec, units));
      const crew = crews(s, [site]).get(site) ?? [];
      expect(crew.length).toBeGreaterThan(0);
      for (const m of crew) expect(spec.crew).toContain(m.profession);
      const treasury0 = vil.stock.coins;
      work(s, 400);
      expect(ensureProd(s).jobs.length).toBe(0);
      expect(jobView(s, 'dad', site).box).toEqual({ [output]: outPer * units });
      expect(vil.stock.coins - treasury0).toBe(wageFor(spec, units));
      r.command('dad', { type: 'jobClaim', site, txId: `cl${n++}` } as never);
      expect(q(s, output)).toBe(outPer * units);
      expect(checkInvariants(s)).toEqual([]);
    });
  }

  it('cancel refunds the unused inputs and wage; save → load mid-job finishes the same', () => {
    const r = room('forest');
    const s = r.game.state;
    const h0 = q(s, 'hide');
    start(r, 'tannery:forest', 20);
    work(s, 30);
    const done = ensureProd(s).jobs[0]!.done;
    expect(done).toBeGreaterThan(0);
    const blob = r.save();
    const r2 = room('forest', blob);
    work(r2.game.state, 400);
    work(s, 400);
    expect(jobView(r2.game.state, 'dad', 'tannery:forest').box).toEqual(jobView(s, 'dad', 'tannery:forest').box);
    // cancel on a fresh job: everything not used comes back
    const r3 = room('forest');
    const s3 = r3.game.state;
    const c0 = acc(s3, 'dad').coins;
    start(r3, 'tannery:forest', 10);
    const id = ensureProd(s3).jobs[0]!.id;
    r3.command('dad', { type: 'jobCancel', id, txId: 'cx1' } as never);
    expect(q(s3, 'hide')).toBe(h0);
    expect(acc(s3, 'dad').coins).toBe(c0);
  });
});
