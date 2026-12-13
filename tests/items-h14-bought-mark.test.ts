/**
 * ITEMS I-H14: a tool bought at a village market carries that village as its mark (`by: 'v:<villageId>'`), so the item card
 * says «Bought in Meadow» / «Куплено: …» instead of nothing. Tools the family already had or crafted keep their own mark;
 * prices, the take order and the save shape (an optional string that already existed) are unchanged.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { migrateItems } from '../shared/repair.ts';
import { checkInvariants } from '../shared/invariants.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { makerMark } from '../shared/maker-mark.ts';
import { BOUGHT_PREFIX, giveTrade } from '../shared/market-take.ts';
import type { GameState } from '../shared/types.ts';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';

const hammers = (s: GameState) => s.inventory.filter((r) => r.id === 'hammer');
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

describe('I-H14: bought tools say where they were bought', () => {
  it('a bought hammer carries the village; the starting hammer keeps its own mark', () => {
    const g = at();
    const s = g.state;
    const start = hammers(s)[0]!;
    const startBy = start.by;
    buy(g, 2, 'h14:1');
    const bought = hammers(s).filter((r) => r.uid !== start.uid);
    expect(bought).toHaveLength(2);
    for (const r of bought) expect(r.by).toBe(BOUGHT_PREFIX + 'meadow');
    expect(hammers(s).find((r) => r.uid === start.uid)!.by).toBe(startBy);
    expect(makerMark(s, bought[0]!)).toMatchObject({ village: 'meadow', member: false, rank: 0 });
    expect(checkInvariants(s)).toEqual([]);
  });

  it('a crafted (member-marked) tool keeps «Made by»: makerMark has no village for it', () => {
    const g = at();
    const pid = g.state.activeId ?? 'p1';
    const m = makerMark(g.state, { id: 'hammer', by: pid } as never);
    expect(m?.village).toBeUndefined();
  });

  it('giveTrade marks only the rows this buy made, never an older instance', () => {
    const g = at();
    const s = g.state;
    buy(g, 1, 'h14:a', 'meadow');
    const first = hammers(s).filter((r) => r.by === BOUGHT_PREFIX + 'meadow');
    giveTrade(s, s.inventory, 'hammer', 1, 'otherhub');
    expect(hammers(s).filter((r) => r.by === BOUGHT_PREFIX + 'meadow').map((r) => r.uid)).toEqual(first.map((r) => r.uid));
    expect(hammers(s).filter((r) => r.by === BOUGHT_PREFIX + 'otherhub')).toHaveLength(1);
    giveTrade(s, s.inventory, 'wood', 3, 'meadow'); // a plain good gets no mark
    expect(s.inventory.filter((r) => r.id === 'wood' && r.by)).toHaveLength(0);
  });

  it('save → load keeps the mark; the bought hammer still sells back first', () => {
    const g = at();
    buy(g, 1, 'h14:s');
    const before = JSON.stringify(hammers(g.state));
    const h = createGame({ seed: 42, worldV: 2, mapId: 'moontrail' } as never);
    h.tick(0.1);
    applySaveBlob(h.state, deserializeSave(serializeState(g.state))!);
    migrateItems(h.state);
    expect(JSON.stringify(hammers(h.state))).toBe(before);
    const startUid = hammers(g.state).find((r) => !r.by?.startsWith(BOUGHT_PREFIX))!.uid;
    g.command({ type: 'villageTrade', villageId: 'meadow', side: 'sell', key: 'tools', amount: 1, txId: 'h14:sb', upTo: true } as never);
    expect(hammers(g.state).map((r) => r.uid)).toEqual([startUid]);
  });

  it('the card line exists in RU and EN', () => {
    expect((en as Record<string, string>)['items.bought_in']).toBe('Bought in');
    expect((ru as Record<string, string>)['items.bought_in']).toMatch(/[А-я]/);
  });
});
