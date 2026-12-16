import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { v1HorizonOn, v1RidgeAngle } from '../shared/world/v1-horizon.ts';

const angDiff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe('W119 V1-HORIZON: the family world gets the distant hills, high side toward where its land rises', () => {
  it('v1 takes the bands; v2 keeps its own rule', () => {
    expect(v1HorizonOn({ worldV: 1 })).toBe(true);
    expect(v1HorizonOn({})).toBe(true);
    expect(v1HorizonOn({ worldV: 2 })).toBe(false);
  });
  it('the high side turns toward the higher ground', () => {
    for (const toward of [0.4, 2.1, -1.3, 3.0]) {
      // a plain tilted toward `toward`
      const h = (x: number, z: number) => (x * Math.sin(toward) + z * Math.cos(toward)) * 0.05;
      const a = v1RidgeAngle({ seed: Math.round(toward * 100), camp: { x: 0, z: 0 } }, h);
      expect(angDiff(a, toward)).toBeLessThan((2 * Math.PI) / 32 + 1e-9);
    }
  });
  it('is deterministic for a real family world', () => {
    const g = createGame({ seed: 42, worldV: 1, mapId: 'moontrail' } as never);
    const a = v1RidgeAngle(g.state, g.heightAt);
    const b = v1RidgeAngle({ ...g.state, seed: 42 }, g.heightAt);
    expect(a).toBe(b);
    expect(Number.isFinite(a)).toBe(true);
  });
});
