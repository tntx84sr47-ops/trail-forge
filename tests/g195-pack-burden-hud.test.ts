import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { ensureMarket } from '../shared/market.ts';
import {
  hasTradePackBurden,
  packBurdenChipText,
  packBurdenHud,
} from '../shared/horse-pack-split.ts';

describe('G195 trade-pack burden HUD', () => {
  it('returns null without a pack and a chip when loaded', () => {
    const g = createGame({ seed: 'g195', mapId: 'moontrail' });
    expect(packBurdenHud(g.state)).toBeNull();
    expect(hasTradePackBurden(g.state)).toBe(false);

    const mk = ensureMarket(g.state);
    mk.packs[g.state.activeId] = {
      uid: 'K_g195',
      key: 'food',
      qty: 10,
      from: 'camp',
      to: 'lakeside',
      paid: 4,
      t0: 0,
    };
    const hud = packBurdenHud(g.state)!;
    expect(hud.to).toBe('lakeside');
    expect(hud.key).toBe('food');
    expect(packBurdenChipText(hud, 'en')).toBe('Pack → lakeside');
    expect(packBurdenChipText(hud, 'ru')).toBe('Груз → lakeside');
  });

  it('shows ellipsis when destination is open', () => {
    const g = createGame({ seed: 'g195b', mapId: 'moontrail' });
    ensureMarket(g.state).packs[g.state.activeId] = {
      uid: 'K_open',
      key: 'wood',
      qty: 10,
      from: 'camp',
      paid: 2,
      t0: 0,
    };
    const hud = packBurdenHud(g.state)!;
    expect(hud.to).toBeNull();
    expect(packBurdenChipText(hud, 'en')).toBe('Pack → …');
  });
});
