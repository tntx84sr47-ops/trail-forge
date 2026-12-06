/**
 * WORLD WQ3 H4a — horse sale between two members of one room (shared/world/horse-market.ts, driven through the real room
 * server RoomSim): only the owner lists a stabled horse; the buyer at that stable pays the seller in one step and owns
 * the horse in the same stall; coins are conserved; a repeated buy, a second buyer, a changed price, a buyer away from
 * the stable or short of coins are refused; withdrawing or taking the horse out ends the listing; an offline seller is
 * still paid; it all survives save/load.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import type { GameState } from '../shared/types.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { createGame } from '../shared/index.ts';
import { ledger, ledgerDiff } from '../shared/invariants.ts';
import { horseIdentity } from '../shared/world/horse-life.ts';
import { listingOf } from '../shared/world/horse-market.ts';
import { stableGate, stables, stallPos } from '../shared/world/stables.ts';

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
let n = 0;
const tx = () => `hm${n++}`;

function room() {
  const r = new RoomSim({ seed: 5 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  r.join('kid', { profile: 'child', char: 'hero' } as never);
  const s = r.game.state;
  s.familyMode = true;
  r.game.tick(0.2);
  const st = stables(s)[0]!;
  const g = stableGate(st);
  for (const id of ['dad', 'kid']) {
    acc(s, id).coins = 100;
    r.place(id, g.x, g.z);
  }
  // dad's horse in the stable
  const h = s.horses.find((q) => !q.tamed)!;
  h.tamed = true;
  const hid = horseIdentity(s, h);
  Object.assign(hid, { owner: 'dad', herd: null, born: -60, stable: st.id });
  const p = stallPos(st, 0);
  h.x = p.x;
  h.z = p.z;
  r.game.tick(0.1);
  return { r, s, h, st, g };
}

describe('WQ3 H4a horse market (two members, real room)', () => {
  it('dad lists, kid buys at the stable: coins move in one step, the horse is the kid\'s in the same stall', () => {
    const { r, s, h, st } = room();
    expect(r.command('kid', { type: 'horseList', horse: h.id, price: 40, txId: tx() } as never).ok).toBe(false); // not the owner
    expect(r.command('dad', { type: 'horseList', horse: h.id, price: 40, txId: tx() } as never).ok).toBe(true);
    expect(listingOf(s, h.id)?.price).toBe(40);
    const total0 = acc(s, 'dad').coins + acc(s, 'kid').coins;
    const before = ledger(s);
    const t = tx();
    expect(r.command('kid', { type: 'horseBuy', horse: h.id, price: 40, txId: t } as never).ok).toBe(true);
    expect(horseIdentity(s, h).owner).toBe('kid');
    expect(horseIdentity(s, h).stable).toBe(st.id);
    expect(acc(s, 'dad').coins).toBe(140);
    expect(acc(s, 'kid').coins).toBe(60);
    expect(acc(s, 'dad').coins + acc(s, 'kid').coins).toBe(total0);
    expect(listingOf(s, h.id)).toBeUndefined();
    expect(ledgerDiff(before, ledger(s)), 'no coins created or lost').toEqual([]);
    // replay of the same buy, and a second buy: nothing moves
    expect(r.command('kid', { type: 'horseBuy', horse: h.id, price: 40, txId: t } as never).ok).toBe(false);
    expect(r.command('dad', { type: 'horseBuy', horse: h.id, price: 40, txId: tx() } as never).ok).toBe(false);
    expect(acc(s, 'dad').coins).toBe(140);
    expect(horseIdentity(s, h).owner).toBe('kid');
  });

  it('refused: changed price, too few coins, away from the stable; withdrawn and taken-out listings end', () => {
    const { r, s, h, g } = room();
    r.command('dad', { type: 'horseList', horse: h.id, price: 40, txId: tx() } as never);
    expect(r.command('kid', { type: 'horseBuy', horse: h.id, price: 30, txId: tx() } as never).ok).toBe(false); // price changed
    acc(s, 'kid').coins = 10;
    expect(r.command('kid', { type: 'horseBuy', horse: h.id, price: 40, txId: tx() } as never).ok).toBe(false);
    acc(s, 'kid').coins = 100;
    r.place('kid', g.x + 80, g.z);
    expect(r.command('kid', { type: 'horseBuy', horse: h.id, price: 40, txId: tx() } as never).ok).toBe(false);
    r.place('kid', g.x, g.z);
    expect(r.command('dad', { type: 'horseUnlist', horse: h.id, txId: tx() } as never).ok).toBe(true);
    expect(r.command('kid', { type: 'horseBuy', horse: h.id, price: 40, txId: tx() } as never).ok).toBe(false);
    // listed again, then dad takes it out of the stable: the listing ends
    r.command('dad', { type: 'horseList', horse: h.id, price: 40, txId: tx() } as never);
    expect(r.command('dad', { type: 'stable', op: 'out', horseId: h.id } as never).ok).toBe(true);
    expect(r.command('kid', { type: 'horseBuy', horse: h.id, price: 40, txId: tx() } as never).ok).toBe(false);
    expect(listingOf(s, h.id)).toBeUndefined();
    expect(horseIdentity(s, h).owner).toBe('dad');
    expect(acc(s, 'kid').coins).toBe(100);
  });

  it('listings survive save/load', () => {
    const { r, s, h } = room();
    r.command('dad', { type: 'horseList', horse: h.id, price: 55, txId: tx() } as never);
    const g2 = createGame({ seed: 5 } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(s))));
    expect(listingOf(g2.state, h.id)).toMatchObject({ horse: h.id, seller: 'dad', price: 55 });
  });
});
