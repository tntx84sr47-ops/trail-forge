/**
 * ITEMS E02 (rest): durable txId dedup. The global ring keeps only the last SEEN_CAP ids of everybody; a client message replayed
 * after that (reconnect queue, a stuck socket) used to be applied again. Now each member also keeps their own last SEEN_PER ids
 * and a watermark of the client time of ids that left that window, so an old replay is refused however many moves happened
 * since, it survives save / load, and nobody can move someone else's watermark with a forged txId.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { ensureMarket, parseTx, SEEN_CAP, SEEN_PER } from '../shared/market.ts';
import type { GameState } from '../shared/types.ts';

const IDS = ['dad', 'mom'] as const;
const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
function room(save?: string): RoomSim {
  const r = new RoomSim({ seed: 9, ...(save ? { save } : {}) });
  for (const id of IDS) r.join(id, { profile: 'adult', char: 'hero' });
  if (save) return r;
  const s = r.game.state;
  s.familyMode = true;
  const v = s.villages[0]!;
  v.stockCap = 100_000; // room for hundreds of 1-wood sales
  v.stock.coins = 1_000_000;
  for (const [i, id] of IDS.entries()) {
    r.place(id, v.center.x + i, v.center.z);
    addItem(acc(s, id).inventory, 'wood' as never, 5000);
  }
  return r;
}
const tx = (pid: string, t: number, n = 0) => `${pid}.${t.toString(36)}.${n}.r${n}`;
const sell = (r: RoomSim, who: string, txId: string) =>
  r.command(who, { type: 'villageTrade', villageId: r.game.state.villages[0]!.id, side: 'sell', key: 'wood', amount: 1, txId } as never);
/** Units sold so far (minus wood left in the bag): every accepted sale takes exactly 1 (coins are a poor probe: the price falls as the village fills). */
const sold = (r: RoomSim, id: string) => -itemQty(acc(r.game.state, id).inventory, 'wood' as never);

describe('E02 durable tx dedup', () => {
  it('parses client ids; others fall back to the ring', () => {
    expect(parseTx('dad.lz1k2.3.ab')).toEqual({ pid: 'dad', t: parseInt('lz1k2', 36) });
    expect(parseTx('a.b.c')).toBeNull();
    expect(parseTx('x1')).toBeNull();
  });

  it('an old message replayed after the global ring and the member window moved on is refused', () => {
    const r = room();
    const first = tx('dad', 1_000_000);
    const c0 = sold(r, 'dad');
    sell(r, 'dad', first);
    const c1 = sold(r, 'dad');
    expect(c1).toBe(c0 + 1);
    // everybody else fills the global ring
    for (let i = 0; i < SEEN_CAP + 10; i++) sell(r, 'mom', tx('mom', 2_000_000 + i, i));
    expect(ensureMarket(r.game.state).seen).not.toContain(first);
    sell(r, 'dad', first); // still in dad's own window
    expect(sold(r, 'dad')).toBe(c1);
    // dad moves on past his own window too
    for (let i = 0; i < SEEN_PER + 5; i++) sell(r, 'dad', tx('dad', 3_000_000 + i, i + 1));
    const c2 = sold(r, 'dad');
    expect(c2).toBeGreaterThan(c1);
    sell(r, 'dad', first); // below the watermark
    sell(r, 'dad', tx('dad', 3_000_000, 1)); // left the window
    expect(sold(r, 'dad')).toBe(c2);
    sell(r, 'dad', tx('dad', 9_000_000, 99)); // a new move still works
    expect(sold(r, 'dad')).toBeGreaterThan(c2);
  });

  it('the guard survives save / load', () => {
    const r = room();
    for (let i = 0; i < SEEN_PER + 3; i++) sell(r, 'dad', tx('dad', 1_000 + i, i));
    const r2 = room(r.save());
    const c = sold(r2, 'dad');
    sell(r2, 'dad', tx('dad', 1_000, 0));
    sell(r2, 'dad', tx('dad', 1_000 + SEEN_PER + 2, SEEN_PER + 2));
    expect(sold(r2, 'dad')).toBe(c);
  });

  it('a forged id naming another member does not touch their watermark', () => {
    const r = room();
    for (let i = 0; i < SEEN_PER + 5; i++) sell(r, 'mom', tx('dad', 9e12 + i, i)); // mom pretends to be dad, far in the future
    expect(ensureMarket(r.game.state).seenBy?.dad).toBeUndefined();
    const c = sold(r, 'dad');
    sell(r, 'dad', tx('dad', 1_000, 1));
    expect(sold(r, 'dad')).toBeGreaterThan(c);
  });
});
