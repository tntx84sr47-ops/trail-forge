import { describe, expect, it } from 'vitest';
import { drinkTarget, MAP_DRINK } from '../shared/world/map-drink.ts';

const sights = [
  { id: 'a', x: 100, z: 0, kind: 'spring' as const },
  { id: 'b', x: 40, z: 0, kind: 'bench' as const },
  { id: 'c', x: -60, z: 0, kind: 'spring' as const },
];
const kid = (thirst: number) => ({ childMode: true, worldV: 2, vitals: { thirst } });

describe('W79 drinkTarget (S-738752d)', () => {
  it('a thirsty child gets the nearest spring (not a bench)', () => {
    expect(drinkTarget(kid(10), { x: 0, z: 0 }, sights)?.id).toBe('c');
  });
  it('no button when not thirsty, not a child, or already at a spring', () => {
    expect(drinkTarget(kid(MAP_DRINK.thirstBelow), { x: 0, z: 0 }, sights)).toBeNull();
    expect(drinkTarget({ childMode: false, vitals: { thirst: 5 } }, { x: 0, z: 0 }, sights)).toBeNull();
    expect(drinkTarget(kid(5), { x: 98, z: 0 }, sights)).toBeNull();
  });
  it('no springs: no button', () => {
    expect(drinkTarget(kid(5), { x: 0, z: 0 }, [sights[1]!])).toBeNull();
  });
});
