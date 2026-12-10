/**
 * ITEMS I-G1 — production journal:
 *  - every finished batch logs one line (consecutive batches of the same output merge: n, batches, wages);
 *  - waits (inputs / storage full / dull tools) log once until read, and the report keeps only the ones still true;
 *  - «Got it» (prodSeen) marks the journal read; it moves no goods and no coins; the ring stays ≤ LOG_MAX;
 *  - a save made before I-G keeps working (no log, no seen → an empty report).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { ensureProd, tickJobs, wageFor, SITE_KINDS } from '../shared/production.ts';
import { awayReport, logProd, LOG_MAX, prodSeen } from '../shared/production-log.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import type { GameEvent, GameState } from '../shared/types.ts';

function room(village = 'lakeside'): RoomSim {
  const r = new RoomSim({ seed: 7 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages.find((x) => x.id === village) ?? s.villages[0]!;
  r.place('dad', v.center.x, v.center.z);
  s.coins = 5000;
  return r;
}
const vid = (s: GameState) => (s.villages.find((x) => x.id === 'lakeside') ?? s.villages[0]!).id;
const work = (s: GameState, sec: number, events: GameEvent[] = []) => {
  for (let t = 0; t < sec; t += 5) {
    s.simTime += 5;
    tickJobs(s, { events });
  }
};

describe('I-G1 production journal', () => {
  it('a finished job logs one line; Got it clears the report and moves nothing', () => {
    const r = room();
    const s = r.game.state;
    const site = `sawmill:${vid(s)}`;
    addItem(s.inventory, 'wood' as never, 40);
    expect(awayReport(s, 'dad')).toMatchObject({ batches: 0, unread: 0, waits: [] }); // fresh world: nothing to say
    expect(r.command('dad', { type: 'jobStart', site, units: 3, txId: 'a1' } as never).ok).toBe(true);
    work(s, 60);
    const rep = awayReport(s, 'dad');
    expect(rep.batches).toBe(1);
    expect(rep.made).toEqual({ plank: 6 });
    expect(rep.wages).toBe(wageFor(SITE_KINDS.sawmill!, 3));
    expect(rep.unread).toBe(1);
    const L0 = ledger(s);
    expect(r.command('dad', { type: 'prodSeen' } as never).ok).toBe(true);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(awayReport(s, 'dad')).toMatchObject({ batches: 0, unread: 0, made: {} });
    expect(ensureProd(s).seen?.dad).toBe(s.simTime);
  });

  it('a standing order merges its batches into one line; a wait for inputs shows while true', () => {
    const r = room();
    const s = r.game.state;
    const site = `sawmill:${vid(s)}`;
    addItem(s.inventory, 'wood' as never, 40);
    const b = ((ensureProd(s).box.dad ??= {})[`tannery:${vid(s)}`] ??= {});
    b.wood = 4; // inputs for two more batches of 2
    expect(r.command('dad', { type: 'jobStart', site, units: 2, repeat: 3, txId: 'b1' } as never).ok).toBe(true);
    work(s, 200);
    const rep = awayReport(s, 'dad');
    expect(rep.batches).toBe(3);
    expect(rep.made).toEqual({ plank: 12 });
    expect(ensureProd(s).log!.dad!.filter((e) => e.k === 'done').length).toBe(1); // merged
    expect(rep.waits).toEqual([expect.objectContaining({ site, k: 'starved', item: 'plank' })]);
    // goods arrive → the order restarts → the wait drops out of the report (the line stays in the log)
    ((ensureProd(s).box.dad ??= {})[`tannery:${vid(s)}`] ??= {}).wood = 2; // (an emptied box entry is dropped: write anew)
    work(s, 5);
    expect(awayReport(s, 'dad').waits).toEqual([]);
  });

  it('after Got it a new batch starts a new line; waits are logged once until read', () => {
    const p = { log: {}, seen: {} } as Parameters<typeof logProd>[0];
    logProd(p, 'dad', { t: 10, k: 'done', site: 's', item: 'plank', n: 2, w: 1 });
    logProd(p, 'dad', { t: 20, k: 'done', site: 's', item: 'plank', n: 2, w: 1 });
    expect(p.log!.dad).toHaveLength(1);
    expect(p.log!.dad![0]).toMatchObject({ n: 4, b: 2, w: 2, t: 20 });
    expect(prodSeen(p, 'dad', 25)).toBe('ok');
    logProd(p, 'dad', { t: 30, k: 'done', site: 's', item: 'plank', n: 2, w: 1 });
    expect(p.log!.dad).toHaveLength(2); // the read line is not reopened
    logProd(p, 'dad', { t: 31, k: 'full', site: 's', item: 'plank' });
    logProd(p, 'dad', { t: 32, k: 'full', site: 's', item: 'plank' });
    expect(p.log!.dad).toHaveLength(3);
    logProd(p, 'dad', { t: 40 + MERGE_GAP, k: 'done', site: 's', item: 'plank', n: 2 });
    expect(p.log!.dad).toHaveLength(4); // far apart in time → its own line
    for (let i = 0; i < 100; i++) logProd(p, 'dad', { t: 5000 + i, k: 'done', site: 's' + (i % 2), item: 'plank', n: 1 });
    expect(p.log!.dad!.length).toBe(LOG_MAX);
    expect(prodSeen(p, '', 1)).toBe('bad');
    expect(prodSeen(p, 'dad', NaN)).toBe('bad');
  });

  it('dull tools are logged when they cross the line, and drop out once repaired', () => {
    const r = room();
    const s = r.game.state;
    const site = `sawmill:${vid(s)}`;
    addItem(s.inventory, 'wood' as never, 40);
    (ensureProd(s).wear ??= {})[site] = 60.1;
    expect(r.command('dad', { type: 'jobStart', site, units: 10, txId: 'w1' } as never).ok).toBe(true);
    work(s, 200);
    expect(awayReport(s, 'dad').waits).toEqual([expect.objectContaining({ site, k: 'worn' })]);
    ensureProd(s).wear![site] = 100;
    expect(awayReport(s, 'dad').waits).toEqual([]);
  });

  it('an old save (no log / no seen) gives an empty report and survives ensureProd', () => {
    const r = room();
    const s = r.game.state;
    const p = ensureProd(s);
    delete p.log;
    delete p.seen;
    expect(awayReport(s, 'dad')).toMatchObject({ since: 0, batches: 0, unread: 0 });
    p.log = { dad: [{ t: 1, k: 'done', site: 'x', item: 'plank', n: 1, b: 1 }] };
    (p as { seq: unknown }).seq = 'broken'; // forces ensureProd to rebuild
    expect(ensureProd(s).log?.dad).toHaveLength(1);
  });
});

const MERGE_GAP = 700;
