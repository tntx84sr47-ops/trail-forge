import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { ensureHorseAa, horseBagPut, tamedHorse } from '../shared/horse-aa.ts';
import {
  canPutInSaddlebag,
  hasTradePackBurden,
  isTradePackItem,
  TRADE_PACK_ITEM,
} from '../shared/horse-pack-split.ts';
import { ensureMarket } from '../shared/market.ts';

describe('G185 pack vs saddlebag split', () => {
  it('rejects trade_pack into the saddlebag', () => {
    expect(isTradePackItem(TRADE_PACK_ITEM)).toBe(true);
    expect(canPutInSaddlebag('wood')).toBe(true);
    expect(canPutInSaddlebag('trade_pack')).toBe(false);

    const g = createGame({ seed: 'g185', mapId: 'moontrail' });
    const h = tamedHorse(g.state)!;
    ensureHorseAa(h);
    h.summoned = true;
    g.state.inventory.push({ id: 'trade_pack', qty: 1 });
    g.state.inventory.push({ id: 'wood', qty: 3 });
    expect(horseBagPut(g.state, 'trade_pack', 1)).toEqual({ ok: false, reason: 'pack' });
    expect(horseBagPut(g.state, 'wood', 1).ok).toBe(true);
  });

  it('trade pack burden is separate from saddlebag weight', () => {
    const g = createGame({ seed: 'g185b', mapId: 'moontrail' });
    expect(hasTradePackBurden(g.state)).toBe(false);
    const mk = ensureMarket(g.state);
    mk.packs[g.state.activeId] = {
      uid: 'K_g185',
      from: 'camp',
      to: 'lakeside',
      key: 'wood',
      qty: 10,
      paid: 5,
      t0: 0,
    };
    expect(hasTradePackBurden(g.state)).toBe(true);
    const h = tamedHorse(g.state)!;
    ensureHorseAa(h);
    expect(h.bagWeight ?? 0).toBe(0);
  });
});
