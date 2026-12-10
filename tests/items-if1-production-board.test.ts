/**
 * ITEMS I-F1 — production board read model (shared/production-board.ts): every workshop of the world for one member, with
 * blockers + their fixes, my jobs with why they are slow, honest profit (inputs at the own hub, output sold to the best
 * bid or the caravan) and demand, the best job, and claim commands per village. Pure: never changes state.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ensureBook, exchangeHubs, CARAVAN, caravanRefRaw } from '../shared/orderbook.ts';
import { ensureProd, sitesOf, SITE_KINDS } from '../shared/production.ts';
import { FREIGHT_BATCH, productionBoard } from '../shared/production-board.ts';
import { frQuote } from '../shared/freight.ts';
import type { GameState } from '../shared/types.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 4 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 5000;
  addItem(s.inventory, 'wood' as never, 500);
  return r;
}
const here = (s: GameState) => s.villages[0]!.id;
describe('I-F1 production board', () => {
  it('lists every workshop of the world once; mine first, then the ones I stand at, then by distance', () => {
    const r = room();
    const s = r.game.state;
    const b = productionBoard(s, 'dad');
    expect(b.sites.map((x) => x.site).sort()).toEqual(sitesOf(s).sort());
    expect(b.totals.sites).toBe(sitesOf(s).length);
    const nearIdx = b.sites.findIndex((x) => !x.near);
    expect(b.sites.slice(0, nearIdx).every((x) => x.near)).toBe(true);
    expect(b.sites.slice(nearIdx).every((x) => !x.near)).toBe(true);
    // now start a job at the sawmill: it moves to the top
    expect(r.command('dad', { type: 'jobStart', site: `sawmill:${here(s)}`, units: 5, txId: 'a' } as never).ok).toBe(true);
    const b2 = productionBoard(s, 'dad');
    expect(b2.sites[0]!.site).toBe(`sawmill:${here(s)}`);
    expect(b2.sites[0]!.mine).toHaveLength(1);
    expect(b2.totals.jobs).toBe(1);
  });

  it('blockers carry their fix: worn tools (repair + smith), hungry village, full storage (claim), queue (wait)', () => {
    const r = room();
    const s = r.game.state;
    const site = `sawmill:${here(s)}`;
    (ensureProd(s).wear ??= {})[site] = 20;
    s.villages[0]!.stock.food = 0;
    const b = productionBoard(s, 'dad').sites.find((x) => x.site === site)!;
    const tools = b.blockers.find((x) => x.blocker === 'tools')!;
    expect(tools.fix).toBe('repair');
    expect(Object.keys(tools.repair!).length).toBeGreaterThan(0);
    expect(tools.smith).toBeGreaterThan(0);
    expect(b.blockers.find((x) => x.blocker === 'hungry')?.fix).toBe('food');
    expect(b.speed).toBeLessThan(1);
    expect(b.fed).toBe(false);
    // full storage: someone's box fills the site
    const cap = SITE_KINDS.sawmill!.outCap;
    ((ensureProd(s).box.mum ??= {})[site] ??= {}).plank = cap;
    const full = productionBoard(s, 'dad').sites.find((x) => x.site === site)!;
    expect(full.blockers.find((x) => x.blocker === 'full')).toMatchObject({ fix: 'claim', room: 0 });
    // queue: fill both slots with others' jobs, then mine waits
    delete ensureProd(s).box.mum;
    s.villages[0]!.stock.food = 30;
    ensureProd(s).wear![site] = 100;
    for (const id of ['x1', 'x2']) ensureProd(s).jobs.push({ id, site, pid: 'mum', recipe: 'craft_plank', units: 50, done: 0, prog: 0, res: { wood: 50 }, esc: 10, state: 'running', t: s.simTime });
    expect(r.command('dad', { type: 'jobStart', site, units: 3, txId: 'q' } as never).ok).toBe(true);
    const q = productionBoard(s, 'dad').sites.find((x) => x.site === site)!;
    const qb = q.blockers.find((x) => x.blocker === 'queue')!;
    expect(qb.fix).toBe('wait');
    expect(qb.wait).toBeGreaterThan(0);
    expect(q.busy).toBe(2);
    expect(q.jobs).toBe(3);
    // the job's own reason, from the engine's state after a tick
    s.simTime += 1;
    r.command('dad', { type: 'noop' } as never);
    const mine = productionBoard(s, 'dad').sites.find((x) => x.site === site)!.mine[0]!;
    expect(['queue', null]).toContain(mine.why);
    expect(mine.units).toBe(3);
  });

  it('profit is honest: at one hub a job loses the wage (no craft-and-sell loop); a buyer’s bid elsewhere makes it pay', () => {
    const r = room();
    const s = r.game.state;
    const hubs = exchangeHubs(s);
    expect(hubs.length).toBeGreaterThanOrEqual(2);
    const b = productionBoard(s, 'dad');
    for (const x of b.sites)
      for (const rc of x.recipes) {
        if (rc.net === null) continue;
        expect(rc.sellAt && hubs.includes(rc.sellAt)).toBe(true);
        expect(rc.price).toBeGreaterThan(0);
        // no bids yet: priced at the caravan's ×bidMul, flagged as an estimate
        expect(rc.est).toBe(true);
        if (rc.sellAt === rc.hub) expect(rc.net).toBeLessThan(0);
      }
    // a buyer bids high for planks at the other hub → planks pay there, not an estimate
    const s0 = b.sites.find((x) => x.site.startsWith('sawmill:'))!;
    const other = hubs.find((h) => h !== s0.recipes[0]!.hub)!;
    const ref = caravanRefRaw(s, other, 'plank')!;
    ensureBook(s).orders.push({ id: 'B1', pid: 'mum', v: other, item: 'plank', side: 'buy', qty: 40, price: Math.ceil(ref * 3) + 2, esc: 999, t: s.simTime, exp: s.simTime + 3600 } as never);
    const b2 = productionBoard(s, 'dad');
    const saw = b2.sites.find((x) => x.site === s0.site)!.recipes[0]!;
    expect(saw.sellAt).toBe(other);
    expect(saw.est).toBe(false);
    expect(saw.price).toBe(Math.ceil(ref * 3) + 2);
    expect(saw.net).toBeGreaterThan(0);
    expect(saw.demand).toEqual({ best: Math.ceil(ref * 3) + 2, qty: 40 });
    // best = the most coins per unit among workshops with a worker; bestHere only among the ones I stand at
    expect(b2.best).not.toBeNull();
    const nets = b2.sites.filter((x) => x.crew > 0).flatMap((x) => x.recipes.map((rc) => rc.netAfter ?? -1)); // I-F3: after the courier
    expect(b2.best!.net).toBe(Math.max(...nets));
    if (b2.bestHere) expect(b2.sites.find((x) => x.site === b2.bestHere!.site)!.near).toBe(true);
    expect(CARAVAN.bidMul).toBeLessThan(1);
  });

  it('I-F3: profit after the courier — freight 0 in the selling village, a real freight quote (per unit of a batch) elsewhere', () => {
    const r = room();
    const s = r.game.state;
    const b = productionBoard(s, 'dad');
    let far = 0;
    for (const x of b.sites)
      for (const rc of x.recipes) {
        if (rc.net === null) {
          expect(rc.netAfter).toBeNull();
          continue;
        }
        if (rc.sellAt === x.v) expect(rc.freight).toBe(0);
        else {
          const q = frQuote(s, x.v, rc.sellAt!, rc.output, FREIGHT_BATCH * rc.qty)!;
          expect(rc.freight).toBe(Math.round((q.pay / FREIGHT_BATCH) * 10) / 10);
          expect(rc.freight).toBeGreaterThan(0);
          far++;
        }
        expect(rc.netAfter!).toBeCloseTo(rc.net - rc.freight!, 0);
        expect(rc.netAfter!).toBeLessThanOrEqual(rc.net + 0.05);
      }
    expect(far).toBeGreaterThan(0);
    if (b.best) expect(b.best.net).toBeGreaterThan(0);
  });

  it('claims: one jobClaim per workshop with my goods waiting, grouped by village; totals count them', () => {
    const r = room();
    const s = r.game.state;
    const v = here(s);
    const p = ensureProd(s);
    ((p.box.dad ??= {})[`sawmill:${v}`] ??= {}).plank = 12;
    const other = sitesOf(s).find((x) => !x.endsWith(`:${v}`))!;
    ((p.box.dad ??= {})[other] ??= {}).plank = 3;
    const b = productionBoard(s, 'dad');
    expect(b.claims[v]).toEqual([{ type: 'jobClaim', site: `sawmill:${v}` }]);
    expect(b.claims[other.split(':')[1]!]).toEqual([{ type: 'jobClaim', site: other }]);
    expect(b.totals.waiting).toBe(15);
    expect(b.sites.find((x) => x.site === `sawmill:${v}`)!.box).toEqual({ plank: 12 });
  });

  it('is pure: reading the board changes nothing', () => {
    const r = room();
    const s = r.game.state;
    r.command('dad', { type: 'jobStart', site: `sawmill:${here(s)}`, units: 5, txId: 'a' } as never);
    const before = JSON.stringify(s);
    productionBoard(s, 'dad');
    productionBoard(s, 'mum');
    expect(JSON.stringify(s)).toBe(before);
  });
});
