/**
 * ITEMS E11: freight between villages. Pay and goods escrowed at posting; the hauler takes the goods into the bag at the start
 * village (collateral escrowed), delivers at the destination (goods to the poster's box there, pay + collateral back);
 * cancel only while open; expiry and lateness settle by themselves (also offline); no coins created, nothing deleted.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureFr, frQuote, frView, tickFreight, FR_MAX_OPEN, FR_DUR_MIN, FR_TTL_MIN } from '../shared/freight.ts';
import { ensureWo } from '../shared/contracts.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(): RoomSim {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  for (const id of ['dad', 'kid']) {
    acc(s, id).coins = 1000;
    addItem(acc(s, id).inventory, 'wood' as never, 200);
  }
  at(r, 'dad', A(r));
  at(r, 'kid', A(r));
  return r;
}
const A = (r: RoomSim) => r.game.state.villages[0]!.id;
const B = (r: RoomSim) => r.game.state.villages[1]!.id;
function at(r: RoomSim, who: string, v: string) {
  const c = r.game.state.villages.find((x) => x.id === v)!.center;
  r.place(who, c.x, c.z);
}
let n = 0;
const tx = () => `f${n++}`;
const post = (r: RoomSim, who: string, extra: Record<string, unknown> = {}) =>
  r.command(who, { type: 'frPost', from: A(r), dest: B(r), item: 'wood', qty: 50, pay: 20, col: 30, txId: tx(), ...extra } as never);
const cmd = (r: RoomSim, who: string, type: string, id: string, t = tx()) => r.command(who, { type, id, txId: t } as never);
const job = (s: GameState) => ensureFr(s).jobs[0]!;
const wood = (s: GameState, id: string) => itemQty(acc(s, id).inventory, 'wood' as never);
const box = (s: GameState, pid: string, v: string) => ensureWo(s).box[pid]?.[v] ?? {};
const same = (s: GameState, L0: ReturnType<typeof ledger>) => {
  expect(ledgerDiff(L0, ledger(s))).toEqual([]);
  expect(checkInvariants(s)).toEqual([]);
};

describe('E11 freight', () => {
  it('post → accept → walk → deliver: goods travel in the bag, pay + collateral settle, ledger exact at every step', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    const wd = wood(s, 'dad');
    const wk = wood(s, 'kid');
    post(r, 'dad');
    expect(acc(s, 'dad').coins).toBe(980);
    expect(wood(s, 'dad')).toBe(wd - 50);
    same(s, L0);
    const id = job(s).id;
    cmd(r, 'kid', 'frAccept', id);
    expect(job(s).hauler).toBe('kid');
    expect(acc(s, 'kid').coins).toBe(970);
    expect(wood(s, 'kid')).toBe(wk + 50);
    same(s, L0);
    // still at A: cannot deliver there (no teleport)
    cmd(r, 'kid', 'frDeliver', id);
    expect(ensureFr(s).jobs.length).toBe(1);
    at(r, 'kid', B(r));
    cmd(r, 'kid', 'frDeliver', id);
    expect(ensureFr(s).jobs.length).toBe(0);
    expect(acc(s, 'kid').coins).toBe(1000 + 20);
    expect(wood(s, 'kid')).toBe(wk);
    expect(box(s, 'dad', B(r)).wood).toBe(50);
    same(s, L0);
    // the poster claims at B with the ordinary box claim
    at(r, 'dad', B(r));
    r.command('dad', { type: 'woClaim', villageId: B(r), txId: tx() } as never);
    expect(wood(s, 'dad')).toBe(wd);
    same(s, L0);
  });

  it('guards: self, named hauler, far, no collateral, durable items, bad route; replays change nothing', () => {
    const r = room();
    const s = r.game.state;
    post(r, 'dad', { item: 'axe' });
    post(r, 'dad', { dest: A(r) });
    post(r, 'dad', { qty: 0 });
    expect(ensureFr(s).jobs.length).toBe(0);
    post(r, 'dad', { to: 'dad' });
    expect(ensureFr(s).jobs.length).toBe(0);
    post(r, 'dad', { col: 5000 });
    const id = job(s).id;
    cmd(r, 'dad', 'frAccept', id);
    expect(job(s).hauler).toBeUndefined();
    cmd(r, 'kid', 'frAccept', id); // kid has 1000 < 5000
    expect(job(s).hauler).toBeUndefined();
    acc(s, 'kid').coins = 6000;
    at(r, 'kid', B(r));
    cmd(r, 'kid', 'frAccept', id); // far from A
    expect(job(s).hauler).toBeUndefined();
    at(r, 'kid', A(r));
    const t = tx();
    cmd(r, 'kid', 'frAccept', id, t);
    expect(job(s).hauler).toBe('kid');
    const L1 = ledger(s);
    const coins = acc(s, 'kid').coins;
    cmd(r, 'kid', 'frAccept', id, t);
    expect(acc(s, 'kid').coins).toBe(coins);
    same(s, L1);
    cmd(r, 'dad', 'frCancel', id); // taken: no cancel
    expect(ensureFr(s).jobs.length).toBe(1);
  });

  it('a job for a named member only', () => {
    const r = room();
    r.join('mom', { profile: 'adult', char: 'hero' });
    const s = r.game.state;
    acc(s, 'mom').coins = 1000;
    at(r, 'mom', A(r));
    post(r, 'dad', { to: 'kid', col: 0 });
    const id = job(s).id;
    cmd(r, 'mom', 'frAccept', id);
    expect(job(s).hauler).toBeUndefined();
    cmd(r, 'kid', 'frAccept', id);
    expect(job(s).hauler).toBe('kid');
  });

  it('cancel while open returns the pay and puts the goods in the poster box at the start', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    post(r, 'dad');
    cmd(r, 'dad', 'frCancel', job(s).id);
    expect(ensureFr(s).jobs.length).toBe(0);
    expect(acc(s, 'dad').coins).toBe(1000);
    expect(box(s, 'dad', A(r)).wood).toBe(50);
    same(s, L0);
  });

  it('expiry: an offer nobody took refunds; a late carry pays the poster the collateral and the hauler keeps the goods', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    post(r, 'dad', { ttl: FR_TTL_MIN });
    s.simTime += FR_TTL_MIN + 1;
    tickFreight(s, { events: [] });
    expect(ensureFr(s).jobs.length).toBe(0);
    expect(acc(s, 'dad').coins).toBe(1000);
    expect(box(s, 'dad', A(r)).wood).toBe(50);
    same(s, L0);
    const wk = wood(s, 'kid');
    post(r, 'dad', { dur: FR_DUR_MIN });
    cmd(r, 'kid', 'frAccept', job(s).id);
    r.leave('dad'); // offline poster: still settles into the slice
    s.simTime += FR_DUR_MIN + 1;
    tickFreight(s, { events: [] });
    expect(ensureFr(s).jobs.length).toBe(0);
    expect(acc(s, 'dad').coins).toBe(1000 - 20 + 20 + 30);
    expect(acc(s, 'kid').coins).toBe(970);
    expect(wood(s, 'kid')).toBe(wk + 50);
    same(s, L0);
  });

  it('limit, quote and view', () => {
    const r = room();
    const s = r.game.state;
    for (let i = 0; i < FR_MAX_OPEN + 2; i++) post(r, 'dad', { qty: 5, pay: 1, col: 0 });
    expect(ensureFr(s).jobs.length).toBe(FR_MAX_OPEN);
    const q = frQuote(s, A(r), B(r), 'wood', 50)!;
    expect(q.m).toBeGreaterThan(0);
    expect(q.pay).toBeGreaterThanOrEqual(1);
    expect(q.col).toBeGreaterThan(0);
    expect(frQuote(s, A(r), A(r), 'wood', 5)).toBeNull();
    const v = frView(s, 'kid', A(r));
    expect(v.offers.length).toBe(FR_MAX_OPEN);
    expect(v.offers.every((o) => o.canTake && !o.mine)).toBe(true);
    expect(frView(s, 'dad', A(r)).posted.length).toBe(FR_MAX_OPEN);
  });

  it('two plain rows of one item in the bag: posting and delivering take from both rows and never duplicate (E10 woDeliver too)', () => {
    const r = room();
    const s = r.game.state;
    const dad = acc(s, 'dad');
    dad.inventory = dad.inventory.filter((x) => x.id !== 'stone');
    dad.inventory.push({ id: 'stone' as never, qty: 2 }, { id: 'stone' as never, qty: 5 });
    const L0 = ledger(s);
    post(r, 'dad', { item: 'stone', qty: 6, col: 0 });
    expect(job(s).goods).toBe(6);
    expect(dad.inventory.filter((x) => x.id === 'stone').reduce((a, x) => a + x.qty, 0)).toBe(1);
    same(s, L0);
    // E10: a work-order delivery from two rows
    const kid = acc(s, 'kid');
    kid.inventory = kid.inventory.filter((x) => x.id !== 'stone');
    kid.inventory.push({ id: 'stone' as never, qty: 1 }, { id: 'stone' as never, qty: 4 });
    const L1 = ledger(s);
    r.command('dad', { type: 'woPost', villageId: A(r), item: 'stone', qty: 5, pay: 1, txId: tx() } as never);
    const wo = ensureWo(s).orders[0]!;
    r.command('kid', { type: 'woDeliver', id: wo.id, qty: 5, txId: tx() } as never);
    expect(kid.inventory.filter((x) => x.id === 'stone').length).toBe(0);
    same(s, L1);
  });
});
