/**
 * ITEMS E08: production job engine, first site the sawmill (craft_plank: 1 wood → 2 planks, 2 s per unit per worker).
 * 100 wood → 200 planks exactly once; inputs reserved and wage escrowed at start, paid to the village as units finish;
 * 2 worker slots FIFO; full site storage blocks without deleting anything; cancel refunds the rest; save / load mid-job
 * finishes identically to an uninterrupted run; guards (far, bad, need, dup, limit) change nothing.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty, takeItem } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureProd, jobView, MAX_JOBS, SITE_KINDS, tickJobs, wageFor } from '../shared/production.ts';
import type { GameState } from '../shared/types.ts';

const IDS = ['dad', 'mom'] as const;
const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(save?: string): RoomSim {
  const r = new RoomSim({ seed: 4, ...(save ? { save } : {}) });
  for (const id of IDS) r.join(id, { profile: 'adult', char: 'hero' });
  if (save) return r;
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  // speed-1 crew (builder + porter) so the timings here are round; worker skills are tests/items-e09
  for (const n of s.npcs) if (n.villageId === v.id && n.profession === 'lumberjack') n.profession = 'mason' as never;
  for (const [i, id] of IDS.entries()) {
    r.place(id, v.center.x + i, v.center.z);
    acc(s, id).coins = 1000;
    addItem(acc(s, id).inventory, 'wood' as never, 500);
  }
  return r;
}
const site = (s: GameState) => `sawmill:${s.villages[0]!.id}`;
let n = 0;
const start = (r: RoomSim, who: string, units: number, txId = `j${n++}`) => r.command(who, { type: 'jobStart', site: site(r.game.state), units, txId } as never);
const claim = (r: RoomSim, who: string) => r.command(who, { type: 'jobClaim', site: site(r.game.state), txId: `c${n++}` } as never);
/** Advance only the production clock (direct tick; one test drives the real world tick). */
const work = (s: GameState, sec: number, step = 10) => {
  for (let t = 0; t < sec; t += step) {
    s.simTime += Math.min(step, sec - t);
    tickJobs(s, { events: [] });
  }
};
const planks = (s: GameState, id: string) => itemQty(acc(s, id).inventory, 'plank' as never);
const wood = (s: GameState, id: string) => itemQty(acc(s, id).inventory, 'wood' as never);

describe('E08 production jobs (sawmill)', () => {
  it('100 wood → 200 planks through the real world tick; wage to the village; exactly once', async () => {
    const r = room();
    const s = r.game.state;
    const v = s.villages[0]!;
    const L0 = ledger(s);
    const t0 = v.stock.coins + ((s.market as { book?: { orders: { pid: string; side: string; esc: number }[] } }).book?.orders ?? []).filter((o) => o.pid === `npc:${v.id}` && o.side === 'buy').reduce((a, o) => a + o.esc, 0);
    const w0 = wood(s, 'dad');
    const c0 = acc(s, 'dad').coins;
    expect(start(r, 'dad', 100)).toBeTruthy();
    expect(wood(s, 'dad')).toBe(w0 - 100);
    expect(acc(s, 'dad').coins).toBe(c0 - wageFor(SITE_KINDS.sawmill!, 100));
    for (let i = 0; i < 205 * 20; i++) {
      r.advance(0.05); // 100 units × 2 s, one worker
      if (i % 400 === 0) await new Promise((ok) => setTimeout(ok, 0)); // keep the vitest worker RPC alive
    }
    expect(ensureProd(s).jobs.length).toBe(0);
    expect(jobView(s, 'dad', site(s)).box).toEqual({ plank: 200 });
    // the wage (the village also trades on its own; I-A1: from the first minute, so count its funded bids on the book too)
    const esc = (x: GameState) => ((x.market as { book?: { orders: { pid: string; side: string; esc: number }[] } }).book?.orders ?? []).filter((o) => o.pid === `npc:${v.id}` && o.side === 'buy').reduce((a, o) => a + o.esc, 0);
    expect(v.stock.coins + esc(s) - t0).toBeGreaterThanOrEqual(20);
    claim(r, 'dad');
    expect(planks(s, 'dad')).toBe(200);
    for (let i = 0; i < 200; i++) r.advance(0.05);
    expect(planks(s, 'dad')).toBe(200);
    expect(ledgerDiff(L0, ledger(s)).filter((x) => x.startsWith('uid'))).toEqual([]); // the world itself grows goods; units are checked in the next test
    expect(checkInvariants(s)).toEqual([]);
  });

  it('conservation: wood consumed = units done, planks = 2 × units, coins move player → village only', () => {
    const r = room();
    const s = r.game.state;
    const v = s.villages[0]!;
    const L0 = ledger(s);
    start(r, 'dad', 37);
    work(s, 41); // 20 units done, one in progress
    const j = ensureProd(s).jobs[0]!;
    expect(j.done).toBe(20);
    expect(j.res.wood).toBe(17);
    const L1 = ledger(s);
    expect(L1.units.wood! - L0.units.wood!).toBe(-20);
    expect((L1.units.plank ?? 0) - (L0.units.plank ?? 0)).toBe(40);
    expect(L1.coins).toBeCloseTo(L0.coins, 9);
    expect(v.stock.coins).toBeGreaterThan(0);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('two worker slots, FIFO: the third job waits until a slot frees', () => {
    const r = room();
    const s = r.game.state;
    start(r, 'dad', 10);
    start(r, 'mom', 10);
    start(r, 'dad', 10);
    work(s, 10);
    const st = ensureProd(s).jobs.map((j) => [j.pid, j.state, j.done]);
    expect(st).toEqual([['dad', 'running', 5], ['mom', 'running', 5], ['dad', 'queued', 0]]);
    work(s, 20);
    expect(ensureProd(s).jobs.map((j) => [j.pid, j.done])).toEqual([['dad', 5]]); // third started when the first two ended
    work(s, 10);
    expect(ensureProd(s).jobs.length).toBe(0);
    expect(jobView(s, 'dad', site(s)).box).toEqual({ plank: 40 });
    expect(jobView(s, 'mom', site(s)).box).toEqual({ plank: 20 });
  });

  it('full storage blocks (nothing deleted), a claim frees room and the job resumes', () => {
    const r = room();
    const s = r.game.state;
    const spec = SITE_KINDS.sawmill!;
    const cap = spec.outCap;
    spec.outCap = 30;
    try {
      const L0 = ledger(s);
      start(r, 'dad', 40);
      const ev: { type: string; key?: string }[] = [];
      for (let i = 0; i < 20; i++) {
        s.simTime += 10;
        tickJobs(s, { events: ev as never });
      }
      const j = ensureProd(s).jobs[0]!;
      expect(j.state).toBe('blocked');
      expect(j.done).toBe(15); // 15 × 2 planks = 30 = the storage
      expect(ev.filter((e) => e.key === 'toast.job_blocked').length).toBe(1);
      expect(ledger(s).units.wood! - L0.units.wood!).toBe(-15);
      claim(r, 'dad');
      expect(planks(s, 'dad')).toBe(30);
      work(s, 60); // room for 15 more units, then blocked again
      expect(ensureProd(s).jobs[0]!.done).toBe(30);
      claim(r, 'dad');
      work(s, 60);
      expect(ensureProd(s).jobs.length).toBe(0);
      expect(planks(s, 'dad')).toBe(60);
      expect(jobView(s, 'dad', site(s)).box).toEqual({ plank: 20 });
      expect(ledger(s).units.wood! - L0.units.wood!).toBe(-40);
      expect(checkInvariants(s)).toEqual([]);
    } finally {
      spec.outCap = cap;
    }
  });

  it('cancel mid-way: remaining wood and unpaid wage come back; finished planks stay in the box', () => {
    const r = room();
    const s = r.game.state;
    const w0 = wood(s, 'dad');
    const c0 = acc(s, 'dad').coins;
    start(r, 'dad', 50);
    work(s, 40); // 20 units
    const id = ensureProd(s).jobs[0]!.id;
    r.command('dad', { type: 'jobCancel', id, txId: 'cx' } as never);
    expect(ensureProd(s).jobs.length).toBe(0);
    expect(wood(s, 'dad')).toBe(w0 - 20);
    expect(c0 - acc(s, 'dad').coins).toBe(Math.floor(SITE_KINDS.sawmill!.wage * 20)); // only the wage for done units
    expect(jobView(s, 'dad', site(s)).box).toEqual({ plank: 40 });
    r.command('dad', { type: 'jobCancel', id, txId: 'cx' } as never); // replay: nothing
    expect(wood(s, 'dad')).toBe(w0 - 20);
    r.command('mom', { type: 'jobCancel', id, txId: 'cm' } as never); // not hers: nothing
    expect(checkInvariants(s)).toEqual([]);
  });

  it('save / load mid-job finishes exactly like an uninterrupted run', () => {
    const run = (restart: boolean) => {
      let r = room();
      start(r, 'dad', 60, 'same');
      start(r, 'mom', 25, 'same2');
      work(r.game.state, 30);
      if (restart) {
        const save = r.save();
        r = room(save);
      }
      work(r.game.state, 200);
      return JSON.stringify([ensureProd(r.game.state).box, ensureProd(r.game.state).jobs, r.game.state.villages[0]!.stock.coins]);
    };
    expect(run(true)).toBe(run(false));
  });

  it('guards change nothing: far, bad units, not enough wood or coins, replayed tx, job limit', () => {
    const r = room();
    const s = r.game.state;
    acc(s, 'mom').coins = 0;
    takeItem(acc(s, 'dad').inventory, 'wood' as never, wood(s, 'dad') - 500); // exactly 500 wood
    const snap = () => JSON.stringify([ledger(s), ensureProd(s).jobs.length]);
    const b0 = snap();
    for (const u of [0, -1, 1.5, 501, Number.NaN]) start(r, 'dad', u);
    expect(snap()).toBe(b0);
    start(r, 'mom', 10);
    expect(snap()).toBe(b0);
    start(r, 'dad', 499); // ok (has 500)
    start(r, 'dad', 2); // only 1 wood left
    expect(ensureProd(s).jobs.length).toBe(1);
    acc(s, 'dad').coins = 1000;
    addItem(acc(s, 'dad').inventory, 'wood' as never, 100);
    start(r, 'dad', 1, 'dupe');
    start(r, 'dad', 1, 'dupe');
    expect(ensureProd(s).jobs.length).toBe(2);
    for (let i = 0; i < 5; i++) start(r, 'dad', 1);
    expect(ensureProd(s).jobs.filter((j) => j.pid === 'dad').length).toBe(MAX_JOBS);
    const far = s.villages[1]!;
    r.place('mom', far.center.x, far.center.z);
    acc(s, 'mom').coins = 1000;
    start(r, 'mom', 1);
    expect(ensureProd(s).jobs.filter((j) => j.pid === 'mom').length).toBe(0);
    expect(checkInvariants(s)).toEqual([]);
  });
});
