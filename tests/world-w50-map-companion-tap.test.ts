import { describe, expect, it } from 'vitest';
import { besideCompanion, companionAtTap, type CompanionHit } from '../shared/world/map-companions.ts';

/** W50 (S-913dac5): a tap on a companion badge on the map walks to stand beside them. */
const hits: CompanionHit[] = [
  { id: 'adam', px: 100, py: 100, r: 20, x: 50, z: 60 },
  { id: 'jacqueline', px: 125, py: 100, r: 20, x: -30, z: 10 },
];

describe('W50 tap a companion on the map', () => {
  it('picks the nearest badge within its radius, else none', () => {
    expect(companionAtTap(hits, 104, 98)?.id).toBe('adam');
    expect(companionAtTap(hits, 118, 100)?.id).toBe('jacqueline'); // both in reach: the nearer wins
    expect(companionAtTap(hits, 100, 125)).toBeNull();
    expect(companionAtTap([], 100, 100)).toBeNull();
  });

  it('walks to 2 m short of the companion on the line from the hero; already there → their spot', () => {
    const b = besideCompanion({ x: 10, z: 0 }, 0, 0);
    expect(b.x).toBeCloseTo(8);
    expect(b.z).toBeCloseTo(0);
    expect(besideCompanion({ x: 1, z: 1 }, 0, 0)).toEqual({ x: 1, z: 1 });
    const c = besideCompanion({ x: 30, z: 40 }, 0, 0, 5);
    expect(Math.hypot(c.x - 30, c.z - 40)).toBeCloseTo(5);
  });
});
