/**
 * ITEMS I-D4a — "Send by freight" from a far box. Goods in my boxes at a far village (work-order box, exchange box,
 * workshop box) go on an E11 courier offer posted from where I stand: pay escrowed, goods escrowed AT the far village, they
 * reach me only in a real hauler's bag; cancel returns them to my box there; no coins / goods created or lost.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { ensureFr } from '../shared/freight.ts';
import { ensureWo, woBoxPut } from '../shared/contracts.ts';
import { ensureBook } from '../shared/orderbook.ts';
import { ensureProd } from '../shared/production.ts';
import { boxStock } from '../shared/box-freight.ts';
import { storageView } from '../shared/storage-view.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
const A = (r: RoomSim) => r.game.state.villages[0]!.id;
const B = (r: RoomSim) => r.game.state.villages[1]!.id;
function at(r: RoomSim, who: string, v: string) {
  const c = r.game.state.villages.find((x) => x.id === v)!.center;
  r.place(who, c.x, c.z);
}
let n = 0;
const tx = () => `bf${n++}`;
function room(): RoomSim {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  for (const id of ['dad', 'kid']) acc(s, id).coins = 500;
  // dad's goods wait at A (far): 30 planks in the work-order box, 20 in the exchange box, 15 in a workshop box there
  woBoxPut(s, 'dad', A(r), 'plank', 30);
  ((ensureBook(s).box.dad ??= {})[A(r)] ??= {}).plank = 20;
  ((ensureProd(s).box.dad ??= {})[`sawmill:${A(r)}`] ??= {}).plank = 15;
  at(r, 'dad', B(r));
  at(r, 'kid', A(r));
  return r;
}
const send = (r: RoomSim, who: string, extra: Record<string, unknown> = {}) =>
  r.command(who, { type: 'frPostBox', from: A(r), dest: B(r), item: 'plank', qty: 40, pay: 12, txId: tx(), ...extra } as never);

describe('I-D4a send by freight from a far box', () => {
  it('the storage view offers the far box goods to the village I stand in, with the quoted pay', () => {
    const r = room();
    const s = r.game.state;
    expect(boxStock(s, 'dad', A(r))).toEqual({ plank: 65 });
    const far = storageView(s, 'dad').villages.find((x) => x.v === A(r));
    expect(far?.near).toBe(false);
    expect(far?.send?.[0]).toMatchObject({ item: 'plank', qty: 65, dest: B(r) });
    expect(far!.send![0]!.pay).toBeGreaterThan(0);
    // the kid stands at A: nothing to send to themselves, and dad's boxes are not theirs
    expect(storageView(s, 'kid').villages.find((x) => x.v === A(r))).toBeUndefined();
  });

  it('post from afar → kid takes at A → walks → delivers at B → my box at B; ledger exact at every step', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    send(r, 'dad');
    const f = ensureFr(s);
    expect(f.jobs.length).toBe(1);
    const j = f.jobs[0]!;
    expect(j).toMatchObject({ by: 'dad', from: A(r), dest: B(r), item: 'plank', qty: 40, pay: 12, goods: 40 });
    expect(acc(s, 'dad').coins).toBe(488);
    expect(boxStock(s, 'dad', A(r))).toEqual({ plank: 25 }); // work-order box emptied first, then the exchange box
    expect(ensureWo(s).box.dad?.[A(r)]?.plank).toBeUndefined();
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
    r.command('kid', { type: 'frAccept', id: j.id, txId: tx() } as never);
    expect(itemQty(acc(s, 'kid').inventory, 'plank' as never)).toBe(40);
    at(r, 'kid', B(r));
    r.command('kid', { type: 'frDeliver', id: j.id, txId: tx() } as never);
    expect(f.jobs.length).toBe(0);
    expect(ensureWo(s).box.dad?.[B(r)]?.plank).toBe(40);
    expect(acc(s, 'kid').coins).toBe(512);
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('cancel returns the goods to my box at the far village; pay back', () => {
    const r = room();
    const s = r.game.state;
    const L0 = ledger(s);
    send(r, 'dad');
    const id = ensureFr(s).jobs[0]!.id;
    r.command('dad', { type: 'frCancel', id, txId: tx() } as never);
    expect(ensureFr(s).jobs.length).toBe(0);
    expect(acc(s, 'dad').coins).toBe(500);
    expect(boxStock(s, 'dad', A(r))).toEqual({ plank: 65 });
    expect(ledgerDiff(L0, ledger(s))).toEqual([]);
  });

  it('refuses: more than the boxes hold, not enough coins, durable items, same village, duplicate tx', () => {
    const r = room();
    const s = r.game.state;
    send(r, 'dad', { qty: 66 });
    send(r, 'dad', { pay: 9999 });
    woBoxPut(s, 'dad', A(r), 'axe', 1);
    send(r, 'dad', { item: 'axe', qty: 1 });
    send(r, 'dad', { dest: A(r) });
    expect(ensureFr(s).jobs.length).toBe(0);
    const t = tx();
    send(r, 'dad', { txId: t });
    send(r, 'dad', { txId: t });
    expect(ensureFr(s).jobs.length).toBe(1);
    expect(boxStock(s, 'dad', A(r)).plank).toBe(25);
  });
});
