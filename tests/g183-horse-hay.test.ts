import { describe, it, expect } from 'vitest';
import { HORSE_FEED_IDS, canFeedHorse, feedHorse, ensureHorseAa } from '../shared/horse-aa.ts';
import { createGame } from '../shared/create-game.ts';
import { ITEMS } from '../shared/data.ts';

describe('G183 horse hay feed', () => {
  it('registers hay as preferred feed and consumes it', () => {
    expect(HORSE_FEED_IDS[0]).toBe('hay');
    expect(ITEMS.hay).toBeTruthy();
    const g = createGame({ seed: 'g183', mapId: 'moontrail' });
    const h = g.state.horses.find((x) => x.tamed)!;
    ensureHorseAa(h);
    h.summoned = true;
    h.hunger = 20;
    g.state.inventory.push({ id: 'hay', qty: 2 });
    expect(canFeedHorse(g.state, 'hay').ok).toBe(true);
    expect(feedHorse(g.state, 'hay').ok).toBe(true);
    expect(h.hunger!).toBeGreaterThan(20);
    expect(g.state.inventory.find((s) => s.id === 'hay')?.qty).toBe(1);
  });
});
