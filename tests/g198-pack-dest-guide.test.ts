/**
 * G198: pack destination bearing / distance for the haul HUD.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { ensureMarket } from '../shared/market.ts';
import { compassCard, packDestChipText, packDestGuide, packDestMapPoint } from '../shared/pack-dest-guide.ts';

describe('G198 pack destination guide', () => {
  it('maps deltas to 8-way compass cards', () => {
    expect(compassCard(0, -10)).toBe('N');
    expect(compassCard(10, 0)).toBe('E');
    expect(compassCard(0, 10)).toBe('S');
    expect(compassCard(-10, 0)).toBe('W');
    expect(compassCard(10, -10)).toBe('NE');
  });

  it('returns null without a locked destination; guides when set', () => {
    const g = createGame({ seed: 198, mapId: 'moontrail' });
    expect(packDestGuide(g.state)).toBeNull();

    const dest = g.state.villages[0]!;
    ensureMarket(g.state).packs[g.state.activeId] = {
      uid: 'K_g198',
      key: 'food',
      qty: 10,
      from: 'camp',
      to: dest.id,
      paid: 4,
      t0: 0,
    };
    g.state.player.position.x = dest.center.x - 30;
    g.state.player.position.z = dest.center.z;
    const guide = packDestGuide(g.state)!;
    expect(guide.to).toBe(dest.id);
    expect(guide.card).toBe('E');
    expect(guide.distM).toBeCloseTo(30, 0);
    expect(packDestChipText(guide, 'en')).toMatch(/^Pack → /);
    expect(packDestChipText(guide, 'ru')).toMatch(/^Груз → /);
    expect(packDestChipText(guide, 'en')).toContain('E');
    expect(packDestChipText(guide, 'en')).toContain('30m');
    const pt = packDestMapPoint(g.state)!;
    expect(pt.to).toBe(dest.id);
    expect(pt.x).toBe(dest.center.x);
    expect(pt.z).toBe(dest.center.z);
  });
});
