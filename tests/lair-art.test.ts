// LAIR-ART (COMBAT): the landmark layout of each open-world boss lair (pure, shared/combat/lair-art-model.ts).
import { describe, expect, test } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { allLairs } from '../shared/combat/lair-marks.ts';
import { RIM_IN, RIM_OUT, lairArt } from '../shared/combat/lair-art-model.ts';

const KINDS: Record<string, string> = {
  boss_breakwood: 'log',
  boss_murk_guardian: 'stone',
  boss_squall: 'deadtree',
  boss_white_elk: 'cairn',
  boss_lost_lights_turtle: 'shell',
};

describe('LAIR-ART layout', () => {
  const g = createGame({ seed: 7, worldV: 2 } as never);
  const lairs = allLairs(g.state);

  test('each of the 5 lairs has its own landmark kind', () => {
    expect(lairs).toHaveLength(5);
    for (const l of lairs) expect(lairArt(l).props.some((p) => p.k === KINDS[l.id])).toBe(true);
  });

  test('everything stands on the rim: the fight floor stays clear', () => {
    for (const l of lairs) {
      const a = lairArt(l);
      for (const p of a.props) {
        const d = Math.hypot(p.x - l.x, p.z - l.z) / l.radius;
        expect(d, `${l.id} ${p.k}`).toBeGreaterThanOrEqual(RIM_IN - 0.1);
        expect(d, `${l.id} ${p.k}`).toBeLessThanOrEqual(RIM_OUT + 0.01);
      }
      expect(a.props.length).toBeGreaterThanOrEqual(8);
      expect(a.props.length).toBeLessThanOrEqual(24);
    }
  });

  test('deterministic (same on every device and after reloads), flowers around the heart', () => {
    for (const l of lairs) {
      expect(lairArt(l)).toEqual(lairArt({ ...l }));
      const a = lairArt(l);
      expect(a.flowers.length).toBeGreaterThan(10);
      for (const f of a.flowers) expect(Math.hypot(f.x - a.heart.x, f.z - a.heart.z)).toBeLessThan(6);
    }
  });

  test('Squall trees and Breakwood trunks follow one wind / fall direction', () => {
    for (const [id, k] of [['boss_squall', 'deadtree'], ['boss_breakwood', 'log']] as const) {
      const yaws = lairArt(lairs.find((l) => l.id === id)!).props.filter((p) => p.k === k).map((p) => p.yaw);
      const spread = Math.max(...yaws) - Math.min(...yaws);
      expect(spread, id).toBeLessThan(0.6);
    }
  });
});
