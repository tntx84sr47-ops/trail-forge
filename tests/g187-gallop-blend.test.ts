import { describe, it, expect } from 'vitest';
import {
  blendedLegOffset,
  gaitWeights,
  quadGait,
  sampleAnimal,
  freshAnimalSample,
} from '../client/src/actors/animal-motion.ts';

describe('G187 gallop blend', () => {
  it('ramps gallop weight smoothly across the Dash band', () => {
    const slow = gaitWeights(3.5);
    const mid = gaitWeights(4.8);
    const fast = gaitWeights(6.5);
    expect(slow.gallop).toBeLessThan(0.35);
    expect(mid.gallop).toBeGreaterThan(0.35);
    expect(fast.gallop).toBeGreaterThan(0.85);
    expect(slow.walk + slow.trot + slow.gallop).toBeLessThanOrEqual(1.001);
    expect(fast.trot).toBeLessThan(0.2);
  });

  it('blends leg offsets between trot and gallop', () => {
    const trotOnly = blendedLegOffset(3.2, 0);
    const gallopOnly = blendedLegOffset(7, 0);
    const mix = blendedLegOffset(4.9, 0);
    expect(Math.abs(mix - trotOnly)).toBeGreaterThan(0.01);
    expect(Math.abs(mix - gallopOnly)).toBeGreaterThan(0.01);
    expect(quadGait(7)).toBe('gallop');
  });

  it('sampleAnimal bob grows into the gallop range without a hard snap', () => {
    const a = freshAnimalSample();
    const b = freshAnimalSample();
    sampleAnimal(a, 'horse', 0.25, 4.0);
    sampleAnimal(b, 'horse', 0.25, 5.2);
    expect(Math.abs(b.bob - a.bob)).toBeLessThan(0.08);
    // Phase offsets shift under blend — amp stays bounded
    expect(Math.abs(a.leg0)).toBeLessThan(1.1);
    expect(Math.abs(b.leg0)).toBeLessThan(1.1);
    expect(gaitWeights(4.0).gallop).toBeLessThan(gaitWeights(5.2).gallop);
  });
});
