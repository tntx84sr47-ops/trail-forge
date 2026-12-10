/**
 * ITEMS I-F5 — village chains and standing orders on the workshop job engine:
 *  - src 'box': a job takes its inputs from my finished goods in the SAME village's workshops (not the bag, not another
 *    village); all-or-nothing;
 *  - repeat N (≤ REPEAT_MAX): every batch's wage is escrowed at start; each next batch takes inputs from my boxes there;
 *    with none it waits 'starved' (no worker slot, toast once) and restarts by itself when goods arrive;
 *  - cancel refunds the reserved inputs and every unpaid wage; coins are conserved the whole way (village + escrow + me).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { ensureProd, jobQuote, jobView, tickJobs, wageFor, SITE_KINDS } from '../shared/production.ts';
import { REPEAT_MAX, repeatOf, takeVillageBoxes, villageBoxTotal } from '../shared/production-chain.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { productionBoard } from '../shared/production-board.ts';
import type { GameEvent, GameState } from '../shared/types.ts';

function room(village = 'ridge'): RoomSim {
  const r = new RoomSim({ seed: 4 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === village) ?? s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 5000;
  return r;
}
const vid = (s: GameState, village = 'ridge') => (s.villages.find((x) => x.id === village) ?? s.villages[0]!).id;
const work = (s: GameState, sec: number, events: GameEvent[] = []) => {
  for (let t = 0; t < sec; t += 5) {
    s.simTime += 5;
    tickJobs(s, { events });
  }
};
const box = (s: GameState, site: string, item: string, n: number) => {
  const b = ((ensureProd(s).box.dad ??= {})[site] ??= {});
  b[item] = (b[item] ?? 0) + n;
};

describe('I-F5 chains + standing orders', () => {
  it('helpers: box totals per village, all-or-nothing take, repeat validation', () => {
    const r = room();
    const s = r.game.state;
    const v = vid(s);
    box(s, `smelter:${v}`, 'ingot', 3);
    box(s, `kiln:${v}`, 'ingot', 2);
    box(s, `smelter:forest`, 'ingot', 50); // another village: never counted
    const p = ensureProd(s);
    expect(villageBoxTotal(p, 'dad', v, 'ingot')).toBe(5);
    expect(takeVillageBoxes(p, 'dad', v, { ingot: 6 })).toBe(false);
    expect(villageBoxTotal(p, 'dad', v, 'ingot')).toBe(5); // nothing moved
    expect(takeVillageBoxes(p, 'dad', v, { ingot: 4 })).toBe(true);
    expect(villageBoxTotal(p, 'dad', v, 'ingot')).toBe(1);
    expect(p.box.dad![`smelter:forest`]!.ingot).toBe(50);
    expect([repeatOf(undefined), repeatOf(0), repeatOf(REPEAT_MAX)]).toEqual([0, 0, REPEAT_MAX]);
    expect([repeatOf(REPEAT_MAX + 1), repeatOf(1.5), repeatOf(-1), repeatOf('2')]).toEqual([null, null, null, null]);
  });

  it('chain: the forge eats the smelter’s ingots from my box next door; the bag is untouched', () => {
    const r = room();
    const s = r.game.state;
    const v = vid(s);
    s.inventory = s.inventory.filter((x) => x.id !== 'ingot');
    addItem(s.inventory, 'ingot' as never, 7);
    const site = `forge:${v}`;
    // nothing in my boxes yet: «from my boxes» needs goods
    expect(jobQuote(s, site, 3, 'craft_iron_rod', { src: 'box' }).reason).toBe('need');
    box(s, `smelter:${v}`, 'ingot', 4);
    const q = jobQuote(s, site, 3, 'craft_iron_rod', { src: 'box' });
    expect(q.ok).toBe(true);
    expect(q.have.ingot).toBe(4);
    expect(r.command('dad', { type: 'jobStart', site, units: 3, recipe: 'craft_iron_rod', src: 'box', txId: 'c1' } as never).ok).toBe(true);
    expect(villageBoxTotal(ensureProd(s), 'dad', v, 'ingot')).toBe(1);
    expect(plainTotal(s.inventory, 'ingot' as never)).toBe(7);
    const j = ensureProd(s).jobs.find((x) => x.site === site)!;
    expect(j.src).toBe('box');
    expect(j.res).toEqual({ ingot: 3 });
    // bad sources / repeats are refused
    expect(r.command('dad', { type: 'jobStart', site, units: 1, recipe: 'craft_iron_rod', src: 'far', txId: 'c2' } as never).ok).toBe(false);
    expect(r.command('dad', { type: 'jobStart', site, units: 1, recipe: 'craft_iron_rod', repeat: REPEAT_MAX + 1, txId: 'c3' } as never).ok).toBe(false);
  });

  it('standing order: wage for every batch held at start; each batch restarts from my boxes; coins conserved', () => {
    const r = room('lakeside');
    const s = r.game.state;
    const v = vid(s, 'lakeside');
    const site = `sawmill:${v}`;
    addItem(s.inventory, 'wood' as never, 50);
    box(s, `tannery:${v}`, 'wood', 6); // goods for two more batches of 3
    const L0 = ledger(s);
    const c0 = s.coins;
    const q = jobQuote(s, site, 3, undefined, { repeat: 2 });
    expect(q.wage).toBe(wageFor(SITE_KINDS.sawmill!, 3) * 3);
    expect(r.command('dad', { type: 'jobStart', site, units: 3, repeat: 2, quote: { wage: q.wage, n: q.out.n, item: q.out.item }, txId: 'r1' } as never).ok).toBe(true);
    expect(s.coins).toBe(c0 - q.wage);
    const j = ensureProd(s).jobs.find((x) => x.site === site)!;
    expect(j.rep).toBe(2);
    expect(j.esc).toBe(q.wage);
    const ev: GameEvent[] = [];
    work(s, 400, ev);
    // three batches of 3 → 9 units → 18 planks; my wood box emptied; the job is gone
    expect(ensureProd(s).box.dad?.[site]?.plank).toBe(18);
    expect(villageBoxTotal(ensureProd(s), 'dad', v, 'wood')).toBe(0);
    expect(ensureProd(s).jobs.some((x) => x.id === j.id)).toBe(false);
    expect(ev.filter((e) => e.type === 'toast' && (e as { key?: string }).key === 'toast.job_done').length).toBe(3);
    // wood turned into planks; every coin is somewhere (village treasury got the wages)
    expect(ledgerDiff(L0, ledger(s), { allow: ['wood', 'plank'] })).toEqual([]);
  });

  it('starved: no inputs for the next batch → waits without a worker slot, restarts when goods arrive; cancel refunds', () => {
    const r = room('lakeside');
    const s = r.game.state;
    const v = vid(s, 'lakeside');
    const site = `sawmill:${v}`;
    addItem(s.inventory, 'wood' as never, 50);
    expect(r.command('dad', { type: 'jobStart', site, units: 2, repeat: 3, txId: 's1' } as never).ok).toBe(true);
    const j = ensureProd(s).jobs.find((x) => x.site === site)!;
    const ev: GameEvent[] = [];
    work(s, 120, ev);
    expect(j.state).toBe('starved');
    expect(j.rep).toBe(3);
    expect(ev.filter((e) => e.type === 'toast' && (e as { key?: string }).key === 'toast.job_starved').length).toBe(1);
    expect(jobView(s, 'dad', site).jobs[0]!.eta).toBe(0);
    expect(productionBoard(s, 'dad').sites.find((x) => x.site === site)!.mine[0]!.why).toBe('inputs');
    // a second job of mine at the same site gets a worker (the starved one holds no slot)
    expect(r.command('dad', { type: 'jobStart', site, units: 1, txId: 's2' } as never).ok).toBe(true);
    const j2 = ensureProd(s).jobs.find((x) => x.site === site && x.id !== j.id)!;
    work(s, 30);
    expect(ensureProd(s).jobs.some((x) => x.id === j2.id)).toBe(false); // it got a worker and finished
    expect(j.state).toBe('starved');
    // goods arrive in my box in this village → the order restarts by itself
    const planks0 = ensureProd(s).box.dad?.[site]?.plank ?? 0;
    box(s, `tannery:${v}`, 'wood', 2);
    work(s, 5); // it takes the wood, runs the 2-unit batch (2 s each with a worker) and waits again for the next one
    expect(villageBoxTotal(ensureProd(s), 'dad', v, 'wood')).toBe(0);
    expect(j.rep).toBe(2);
    expect(ensureProd(s).box.dad?.[site]?.plank ?? 0).toBeGreaterThan(planks0);
    // cancel: reserved inputs + every unpaid wage come back
    const c0 = s.coins;
    const back = j.esc;
    const res = j.res.wood ?? 0;
    const w0 = plainTotal(s.inventory, 'wood' as never);
    expect(r.command('dad', { type: 'jobCancel', id: j.id, txId: 's4' } as never).ok).toBe(true);
    expect(s.coins).toBe(c0 + back);
    expect(plainTotal(s.inventory, 'wood' as never)).toBe(w0 + res);
  });
});
