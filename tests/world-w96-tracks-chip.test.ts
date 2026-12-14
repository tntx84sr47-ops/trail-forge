/* WORLD W96 TRACKS-CHIP: «whose tracks?» — pure rules and the name table (tracks-store.ts imports no three, no i18n). */
import { describe, expect, it } from 'vitest';
import { WHOSE, arrowTurn, whoseTracks } from '../client/src/render/world2/tracks-store.ts';
import { GAIT } from '../client/src/render/world2/snow-tracks-model.ts';
import { TRACK_NAMES } from '../client/src/render/world2/tracks-store.ts';

describe('W96 tracks chip', () => {
  it('reads the freshest animal print within reach; nothing when the tracks are farther', () => {
    const prints = [
      { x: 1, z: 0, sp: 'deer', yaw: 0, age: 30 },
      { x: 0, z: 1.5, sp: 'wolf', yaw: 1, age: 5 },
      { x: 9, z: 0, sp: 'fox', yaw: 2, age: 1 },
    ];
    expect(whoseTracks(prints, 0, 0)?.sp).toBe('wolf');
    expect(whoseTracks(prints, 0, -WHOSE.reachM - 1.2)).toBeNull();
    expect(whoseTracks([], 0, 0)).toBeNull();
  });

  it('the arrow turns with the hero (heading-up): ahead = up, to the hero\'s right = +90°, behind = 180°', () => {
    expect(arrowTurn(0, 0)).toBeCloseTo(0);
    // facing +z (yaw 0) the hero's screen-right is world −x (the minimap basis): an animal that went toward −x shows right
    expect(arrowTurn(-Math.PI / 2, 0)).toBeCloseTo(Math.PI / 2);
    expect(Math.abs(arrowTurn(Math.PI, 0))).toBeCloseTo(Math.PI);
    expect(arrowTurn(1.2, 1.2)).toBeCloseTo(0);
  });

  it('every animal that leaves tracks has an emoji and a RU (genitive) and EN name', () => {
    for (const k of Object.keys(GAIT)) {
      const n = TRACK_NAMES[k];
      expect(n, k).toBeTruthy();
      expect(n.e.length).toBeGreaterThan(0);
      expect(n.ru).toMatch(/^[а-яё]+$/);
      expect(n.en).toMatch(/^[A-Z][a-z]+$/);
    }
  });
});
