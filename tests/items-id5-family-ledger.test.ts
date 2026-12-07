/**
 * ITEMS I-D5 — family ledger: per member coins in hand, boxes, escrow (buy coins + freight pay), bag / gear, saddlebag,
 * jobs; the family total is the sum; read-only (the world hash does not change); offline members are still listed.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem } from '../shared/inventory.ts';
import { woBoxPut } from '../shared/contracts.ts';
import { familyLedger } from '../shared/family-ledger.ts';
import type { GameState } from '../shared/types.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  acc(s, 'dad').coins = 200;
  acc(s, 'kid').coins = 50;
  for (const id of ['dad', 'kid']) acc(s, id).inventory = [];
  addItem(acc(s, 'dad').inventory, 'wood' as never, 40);
  acc(s, 'dad').inventory.push({ id: 'axe' as never, qty: 1, uid: 'u1', g: 2, dur: 100 });
  addItem(acc(s, 'kid').inventory, 'fiber' as never, 7);
  const A = s.villages[0]!.id;
  const B = s.villages[1]!.id;
  woBoxPut(s, 'kid', B, 'plank', 9);
  woBoxPut(s, 'kid', B, 'coins', 6);
  const c = s.villages.find((x) => x.id === A)!.center;
  r.place('dad', c.x, c.z);
  r.command('dad', { type: 'frPost', from: A, dest: B, item: 'wood', qty: 10, pay: 8, txId: 'l1' } as never);
  return { r, s };
}

describe('I-D5 family ledger', () => {
  it('per member and total; worth = hand + boxes + held', () => {
    const { s } = room();
    const f = familyLedger(s);
    const dad = f.rows.find((x) => x.pid === 'dad')!;
    const kid = f.rows.find((x) => x.pid === 'kid')!;
    expect(dad).toMatchObject({ coins: 192, bag: 30, gear: 1, held: 8, boxes: 0, child: false });
    expect(dad.worth).toBe(200);
    expect(kid).toMatchObject({ coins: 50, bag: 7, gear: 0, boxes: 9, boxCoins: 6, held: 0, child: true });
    expect(kid.worth).toBe(56);
    expect(f.total).toMatchObject({ coins: 242, bag: 37, gear: 1, boxes: 9, boxCoins: 6, held: 8, worth: 256 });
  });

  it('read-only and lists offline members', () => {
    const { r, s } = room();
    const h = r.stateHash();
    familyLedger(s);
    expect(r.stateHash()).toBe(h);
    (s.players as Record<string, { online: boolean }>).kid!.online = false;
    expect(familyLedger(s).rows.find((x) => x.pid === 'kid')).toMatchObject({ online: false, coins: 50 });
  });
});
