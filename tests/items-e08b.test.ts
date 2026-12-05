/**
 * ITEMS E08b (OWNER-NEXT E08 "sawmill 100 wood → 200 planks only after quote"): jobQuote shows exactly what a job takes
 * and gives before anything moves; jobStart takes exactly that; a stale quote changes nothing; inputs count every plain
 * bag row (split stacks) and never touch graded rows; completion does not depend on how time is sliced (replay / restart
 * / one big catch-up); no plank appears without its wood (no offline mint).
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, plainTotal } from '../shared/inventory.ts';
import { checkInvariants, ledger } from '../shared/invariants.ts';
import { ensureProd, jobQuote, MAX_CATCHUP, tickJobs } from '../shared/production.ts';
import type { GameState } from '../shared/types.ts';
import { createGame } from '../shared/create-game.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(): RoomSim {
  const r = new RoomSim({ seed: 4 });
  for (const id of ['dad', 'mom']) r.join(id, { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  for (const [i, id] of ['dad', 'mom'].entries()) {
    r.place(id, v.center.x + i, v.center.z);
    acc(s, id).coins = 1000;
  }
  return r;
}
const site = (s: GameState) => `sawmill:${s.villages[0]!.id}`;
let n = 0;
const start = (r: RoomSim, who: string, units: number, extra: object = {}) =>
  r.command(who, { type: 'jobStart', site: site(r.game.state), units, txId: `q${n++}`, ...extra } as never).ok;
/** Single player at the first village with 1000 coins and no wood (quote and start in one state). */
function solo() {
  const g = createGame({ seed: 4 });
  const s = g.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  s.player.position.x = v.center.x;
  s.player.position.z = v.center.z;
  s.coins = 1000;
  s.inventory = s.inventory.filter((x) => x.id !== 'wood');
  const go = (units: number, extra: object = {}) => g.command({ type: 'jobStart', site: site(s), units, txId: `s${n++}`, ...extra } as never);
  return { g, s, go };
}
const tick = (s: GameState, sec: number, step: number) => {
  for (let t = 0; t < sec; t += step) {
    s.simTime += Math.min(step, sec - t);
    tickJobs(s, { events: [] });
  }
};

describe('E08b quote before a production job', () => {
  it('100 wood → quote 200 planks, 20 coins; the quote is pure and the start takes exactly that', () => {
    const { s, go } = solo();
    addItem(s.inventory, 'wood' as never, 100);
    const before = JSON.stringify(s);
    const q = jobQuote(s, site(s), 100);
    expect(JSON.stringify(s)).toBe(before);
    expect(q).toMatchObject({ ok: true, inputs: { wood: 100 }, have: { wood: 100 }, wage: 20, out: { item: 'plank', n: 200 } });
    expect(q.crew).toBeGreaterThan(0);
    expect(q.eta).toBeGreaterThan(0);
    const coins = s.coins;
    expect(go(100, { quote: { wage: q.wage, n: q.out.n } })).toBe(true);
    expect(plainTotal(s.inventory, 'wood')).toBe(0);
    expect(s.coins).toBe(coins - 20);
    tick(s, 400, 5);
    const box = ensureProd(s).box[s.activeId]?.[site(s)];
    expect(box).toEqual({ plank: 200 });
    expect(checkInvariants(s)).toEqual([]);
  });

  it('reasons: bad units, far, not enough, job limit; a refused start changes nothing', () => {
    const { s, go } = solo();
    addItem(s.inventory, 'wood' as never, 5);
    expect(jobQuote(s, site(s), 0).reason).toBe('bad');
    expect(jobQuote(s, 'sawmill:nowhere', 1).reason).toBe('bad');
    expect(jobQuote(s, site(s), 6).reason).toBe('need');
    s.coins = 0;
    expect(jobQuote(s, site(s), 1).reason).toBe('need');
    const l0 = JSON.stringify(ledger(s));
    expect(go(1)).toBe(false);
    expect(JSON.stringify(ledger(s))).toBe(l0);
    s.coins = 1000;
    for (let i = 0; i < 3; i++) expect(go(1)).toBe(true);
    expect(jobQuote(s, site(s), 1).reason).toBe('limit');
    s.player.position.x += 500;
    expect(jobQuote(s, site(s), 1).reason).toBe('far');
  });

  it('a stale quote (price or output changed) is refused and moves nothing; the same tx then starts with a fresh quote', () => {
    const { s, go } = solo();
    addItem(s.inventory, 'wood' as never, 100);
    const l0 = JSON.stringify(ledger(s));
    expect(go(50, { quote: { wage: 9, n: 100 }, txId: 'same' })).toBe(false);
    expect(go(50, { quote: { wage: 10, n: 99 }, txId: 'same' })).toBe(false);
    expect(JSON.stringify(ledger(s))).toBe(l0);
    expect(ensureProd(s).jobs.length).toBe(0);
    expect(go(50, { quote: { wage: 10, n: 100 }, txId: 'same' })).toBe(true);
    expect(go(50, { quote: { wage: 10, n: 100 }, txId: 'same' })).toBe(false); // replayed tx
    expect(ensureProd(s).jobs.length).toBe(1);
  });

  it('split plain wood rows count together; a graded wood row is never used as an input', () => {
    const { s, go } = solo();
    const inv = s.inventory;
    inv.push({ id: 'wood' as never, qty: 30 }, { id: 'wood' as never, qty: 7, g: 2 }, { id: 'wood' as never, qty: 40 });
    expect(jobQuote(s, site(s), 70).ok).toBe(true);
    expect(jobQuote(s, site(s), 71).reason).toBe('need');
    expect(go(70)).toBe(true);
    expect(inv.filter((x) => x.id === 'wood')).toEqual([{ id: 'wood', qty: 7, g: 2 }]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('replay: 1 s ticks, 7 s ticks and one big catch-up end in the same state (skilled crew, two jobs)', () => {
    const run = (step: number) => {
      const r = room();
      const s = r.game.state;
      addItem(acc(s, 'dad').inventory, 'wood' as never, 300);
      addItem(acc(s, 'mom').inventory, 'wood' as never, 300);
      expect(start(r, 'dad', 250)).toBe(true);
      expect(start(r, 'mom', 90)).toBe(true);
      tickJobs(s, { events: [] });
      tick(s, MAX_CATCHUP, step);
      const p = ensureProd(s);
      return JSON.stringify([p.box, p.jobs.map((j) => [j.id, j.done, j.esc, j.res]), p.earn, s.villages[0]!.stock.coins]);
    };
    const a = run(1);
    expect(run(7)).toBe(a);
    expect(run(MAX_CATCHUP)).toBe(a);
  });

  it('no mint: over any gap every plank in a box has its wood gone from a job, and coins only move owner → village', () => {
    const r = room();
    const s = r.game.state;
    addItem(acc(s, 'dad').inventory, 'wood' as never, 500);
    const coins0 = acc(s, 'dad').coins + acc(s, 'mom').coins + s.villages[0]!.stock.coins;
    expect(start(r, 'dad', 500)).toBe(true);
    tickJobs(s, { events: [] });
    for (const gap of [1, 50, 10 * MAX_CATCHUP, 3]) {
      s.simTime += gap;
      tickJobs(s, { events: [] });
      const j = ensureProd(s).jobs[0];
      const planks = ensureProd(s).box.dad?.[site(s)]?.plank ?? 0;
      expect(planks).toBe(2 * (500 - (j?.res.wood ?? 0)));
      expect(acc(s, 'dad').coins + acc(s, 'mom').coins + s.villages[0]!.stock.coins + (j?.esc ?? 0)).toBe(coins0);
      expect(checkInvariants(s)).toEqual([]);
    }
  });
});
