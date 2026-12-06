/**
 * G218: map haul ring accent + labels from packDestPhase.
 */
import { describe, it, expect } from 'vitest';
import { packHaulMapAccent } from '../shared/pack-dest-guide.ts';

describe('G218 pack haul map accent', () => {
  it('pulses gently on travel', () => {
    const a = packHaulMapAccent('travel', 0);
    const b = packHaulMapAccent('travel', Math.PI / 6);
    expect(a.labelEn).toBe('Pack');
    expect(a.r).toBeCloseTo(12, 5);
    expect(b.r).toBeGreaterThan(a.r);
    expect(a.stroke).toBe('#c4a15a');
  });

  it('pulses faster/nearer on near and locks solid on ready', () => {
    const near = packHaulMapAccent('near', 0);
    expect(near.labelEn).toBe('Near');
    expect(near.labelRu).toBe('Близко');
    expect(near.lineW).toBe(3);
    expect(near.r).toBeCloseTo(13, 5);

    const ready = packHaulMapAccent('ready', 1.7);
    expect(ready.labelEn).toBe('Deliver');
    expect(ready.labelRu).toBe('Сдать');
    expect(ready.r).toBe(16);
    expect(ready.lineW).toBe(3.5);
    expect(ready.stroke).toBe('#e8b84a');
  });
});
