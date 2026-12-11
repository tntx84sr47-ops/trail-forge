/**
 * ITEMS I-H2: a durable good bought at a village market (the «tools» key = hammer) arrives as a real tool instance at once —
 * Standard, full condition, a fresh uid — exactly what the loader made of it before only at the next load. Prices, the
 * take order (plain first, then like-new, newest first) and the INSTANCE_CAP rule are unchanged.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { itemMax, INSTANCE_CAP, migrateItems } from '../shared/repair.ts';
import { ledger, ledgerDiff, checkInvariants } from '../shared/invariants.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { villageMarket } from '../shared/market.ts';
import type { GameState, InvStack } from '../shared/types.ts';

const hammers = (s: GameState) => s.inventory.filter((r) => r.id === 'hammer');
const uids = (s: GameState) => s.inventory.filter((r) => r.uid).map((r) => r.uid!);
function at(vid = 'meadow') {
  const g = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const v = g.state.villages.find((o) => o.id === vid)!;
  g.state.player.position.x = v.center.x;
  g.state.player.position.z = v.center.z;
  v.stock.tools = 10;
  return g;
}
const buy = (g: ReturnType<typeof createGame>, n: number, tx: string, vid = 'meadow') => g.command({ type: 'villageTrade', villageId: vid, side: 'buy', key: 'tools', amount: n, txId: tx } as never);

describe('I-H2: bought tools are real tools', () => {
  it('one bought hammer: a Standard, full-condition instance with a fresh uid; coins and the ledger add up', () => {
    const g = at();
    const s = g.state;
    const start = hammers(s);
    expect(start).toHaveLength(1); // the starting hammer
    const L0 = ledger(s);
    const c0 = s.coins;
    const t0 = villageMarket(s, 'meadow')!.stock.tools;
    buy(g, 1, 'h2:1');
    const bought = hammers(s).filter((r) => r.uid !== start[0]!.uid);
    expect(bought).toHaveLength(1);
    expect(bought[0]).toMatchObject({ id: 'hammer', qty: 1, g: 0, dur: itemMax('hammer', 0) });
    expect(bought[0]!.uid).toBeTruthy();
    expect(bought[0]!.eq).toBeUndefined();
    expect(hammers(s).some((r) => r.uid === undefined)).toBe(false); // no plain hammer row left behind
    expect(s.coins).toBeLessThan(c0);
    expect(villageMarket(s, 'meadow')!.stock.tools).toBe(t0 - 1);
    expect(new Set(uids(s)).size).toBe(uids(s).length);
    expect(ledgerDiff(L0, ledger(s), { allow: ['hammer'] })).toEqual([]);
    expect(ledger(s).coins).toBeCloseTo(L0.coins, 6);
    expect(checkInvariants(s)).toEqual([]);
  });

  it('three at once: three instances; a replay of the txId adds nothing', () => {
    const g = at();
    buy(g, 3, 'h2:3');
    expect(hammers(g.state).filter((r) => r.uid)).toHaveLength(4);
    const c = g.state.coins;
    buy(g, 3, 'h2:3');
    expect(hammers(g.state)).toHaveLength(4);
    expect(g.state.coins).toBe(c);
  });

  it('INSTANCE_CAP still holds: past the cap the rest stays one plain stack, nothing lost', () => {
    const g = at();
    const s = g.state;
    for (let i = hammers(s).length; i < INSTANCE_CAP; i++) s.inventory.push({ id: 'hammer', qty: 1, g: 0, dur: itemMax('hammer', 0), uid: `cap${i}` } as InvStack);
    buy(g, 2, 'h2:cap');
    expect(hammers(s).filter((r) => r.uid)).toHaveLength(INSTANCE_CAP);
    expect(hammers(s).filter((r) => !r.uid).reduce((a, r) => a + r.qty, 0)).toBe(2);
  });

  it('save → load keeps the bought instance as it is (the loader has nothing left to do)', () => {
    const g = at();
    buy(g, 1, 'h2:s');
    const before = JSON.stringify(hammers(g.state));
    const h = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    h.tick(0.1);
    applySaveBlob(h.state, deserializeSave(serializeState(g.state))!);
    migrateItems(h.state);
    expect(JSON.stringify(hammers(h.state))).toBe(before);
  });

  it('sold back: the market takes the bought (newest like-new) hammer, the starting one stays', () => {
    const g = at();
    const s = g.state;
    const startUid = hammers(s)[0]!.uid;
    buy(g, 1, 'h2:b');
    const boughtUid = hammers(s).find((r) => r.uid !== startUid)!.uid;
    g.command({ type: 'villageTrade', villageId: 'meadow', side: 'sell', key: 'tools', amount: 1, txId: 'h2:sb', upTo: true } as never);
    expect(hammers(s).map((r) => r.uid)).toEqual([startUid]);
    expect(s.market.uidOut).toContain(boughtUid);
    expect(checkInvariants(s)).toEqual([]);
  });
});
