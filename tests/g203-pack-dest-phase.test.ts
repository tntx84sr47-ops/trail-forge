/**
 * G203: pack destination approach phases (travel / near / ready).
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { MARKET_PAD, ensureMarket } from '../shared/market.ts';
import {
  PACK_NEAR_MUL,
  packDestChipText,
  packDestGuide,
  packDestPhaseOf,
} from '../shared/pack-dest-guide.ts';

describe('G203 pack dest approach phase', () => {
  it('classifies travel / near / ready from distance', () => {
    const r = 20;
    const readyR = r + MARKET_PAD;
    expect(packDestPhaseOf(readyR, r)).toBe('ready');
    expect(packDestPhaseOf(readyR + 0.1, r)).toBe('near');
    expect(packDestPhaseOf(readyR * PACK_NEAR_MUL, r)).toBe('near');
    expect(packDestPhaseOf(readyR * PACK_NEAR_MUL + 1, r)).toBe('travel');
  });

  it('guide flips to ready at the village center; chip says Deliver', () => {
    const g = createGame({ seed: 203, mapId: 'moontrail' });
    const dest = g.state.villages[0]!;
    ensureMarket(g.state).packs[g.state.activeId] = {
      uid: 'K_g203',
      key: 'food',
      qty: 10,
      from: 'camp',
      to: dest.id,
      paid: 4,
      t0: 0,
    };
    g.state.player.position.x = dest.center.x;
    g.state.player.position.z = dest.center.z;
    const guide = packDestGuide(g.state)!;
    expect(guide.phase).toBe('ready');
    expect(packDestChipText(guide, 'en')).toBe('Deliver pack!');
    expect(packDestChipText(guide, 'ru')).toBe('Сдать груз!');

    g.state.player.position.x = dest.center.x + (dest.radius + MARKET_PAD) * PACK_NEAR_MUL + 50;
    const far = packDestGuide(g.state)!;
    expect(far.phase).toBe('travel');
  });
});
