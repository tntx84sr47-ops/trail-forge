/**
 * ITEMS I-G3 — «keep stocked»: a standing order with `until N` starts its next batch only while my boxes in that village
 * hold fewer than N of its output. At the target it waits ('stocked': no worker slot, no inputs taken, eta 0) and goes on
 * by itself once I take some; batches stay capped by the repeat count (its wages are held at start); cancel refunds.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { ensureProd, jobView, tickJobs } from '../shared/production.ts';
import { UNTIL_MAX, untilOf, villageBoxTotal } from '../shared/production-chain.ts';
import { productionBoard } from '../shared/production-board.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import type { GameState } from '../shared/types.ts';

function room(): RoomSim {
  const r = new RoomSim({ seed: 9 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === 'lakeside') ?? s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 5000;
  return r;
}
const vid = (s: GameState) => (s.villages.find((x) => x.id === 'lakeside') ?? s.villages[0]!).id;
const work = (s: GameState, sec: number) => {
  for (let t = 0; t < sec; t += 5) {
    s.simTime += 5;
    tickJobs(s, { events: [] });
  }
};
const woodBox = (s: GameState, n: number) => (((ensureProd(s).box.dad ??= {})[`tannery:${vid(s)}`] ??= {}).wood = n);

describe('I-G3 keep stocked', () => {
  it('validation: until needs a standing order and a sane number', () => {
    const r = room();
    const s = r.game.state;
    const site = `sawmill:${vid(s)}`;
    addItem(s.inventory, 'wood' as never, 40);
    expect([untilOf(undefined), untilOf(1), untilOf(UNTIL_MAX)]).toEqual([0, 1, UNTIL_MAX]);
    expect([untilOf(0), untilOf(UNTIL_MAX + 1), untilOf(2.5), untilOf('9')]).toEqual([null, null, null, null]);
    expect(r.command('dad', { type: 'jobStart', site, units: 2, until: 10, txId: 'v1' } as never).ok).toBe(false); // no repeat
    expect(r.command('dad', { type: 'jobStart', site, units: 2, repeat: 2, until: 0, txId: 'v2' } as never).ok).toBe(false);
    expect(r.command('dad', { type: 'jobStart', site, units: 2, repeat: 2, until: 8, txId: 'v3' } as never).ok).toBe(true);
    expect(ensureProd(s).jobs[0]!.until).toBe(8);
  });

  it('stops at the target, holds no slot, goes on when I take planks; coins conserved; cancel refunds', () => {
    const r = room();
    const s = r.game.state;
    const v = vid(s);
    const site = `sawmill:${v}`;
    addItem(s.inventory, 'wood' as never, 40);
    woodBox(s, 20);
    const L0 = ledger(s);
    // 2 units → 4 planks a batch; keep 8 planks in my boxes here, at most 1 + 5 batches
    expect(r.command('dad', { type: 'jobStart', site, units: 2, repeat: 5, until: 8, txId: 'k1' } as never).ok).toBe(true);
    const j = ensureProd(s).jobs.find((x) => x.site === site)!;
    work(s, 200);
    expect(villageBoxTotal(ensureProd(s), 'dad', v, 'plank')).toBe(8);
    expect(j.state).toBe('stocked');
    expect(j.rep).toBe(4); // two batches made, four still allowed
    expect(villageBoxTotal(ensureProd(s), 'dad', v, 'wood')).toBe(18); // only the second batch took wood from my box
    expect(jobView(s, 'dad', site).jobs[0]!.eta).toBe(0);
    const bj = productionBoard(s, 'dad').sites.find((x) => x.site === site)!.mine[0]!;
    expect(bj.why).toBe('stocked');
    expect(bj.until).toBe(8);
    expect(productionBoard(s, 'dad').totals.blocked).toBe(0); // a full stock is not a problem
    // another job of mine gets a worker: the stocked order holds no slot
    expect(r.command('dad', { type: 'jobStart', site, units: 1, txId: 'k2' } as never).ok).toBe(true);
    work(s, 30);
    expect(ensureProd(s).jobs.length).toBe(1);
    // I take my planks → the stock drops → the order goes on by itself up to the target again
    expect(r.command('dad', { type: 'jobClaim', site, txId: 'k3' } as never).ok).toBe(true);
    work(s, 200);
    expect(villageBoxTotal(ensureProd(s), 'dad', v, 'plank')).toBe(8);
    expect(j.state).toBe('stocked');
    expect(j.rep).toBe(2);
    // cancel: every unpaid wage comes back; every coin is somewhere the whole way
    const c0 = s.coins;
    const back = j.esc;
    expect(back).toBeGreaterThan(0);
    expect(r.command('dad', { type: 'jobCancel', id: j.id, txId: 'k4' } as never).ok).toBe(true);
    expect(s.coins).toBe(c0 + back);
    expect(ledgerDiff(L0, ledger(s), { allow: ['wood', 'plank'] })).toEqual([]);
    expect(plainTotal(s.inventory, 'plank' as never)).toBeGreaterThan(0);
  });
});
