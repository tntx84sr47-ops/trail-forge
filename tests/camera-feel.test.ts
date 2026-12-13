import { describe, expect, it } from 'vitest';
import { autoYawBehind, feelDrag } from '../client/src/input/camera-feel.ts';
import { padGlyph } from '../client/src/input/pad-glyph.ts';

describe('on-foot camera feel', () => {
  it('drops a tiny jitter and keeps a real swipe, calmer on the vertical', () => {
    expect(feelDrag(0.0002, 0.0002)).toEqual({ x: 0, y: 0 });
    const swipe = feelDrag(0.04, 0.02);
    expect(Math.abs(swipe.x)).toBeGreaterThan(0.04);
    expect(Math.abs(swipe.y)).toBeLessThan(Math.abs(swipe.x));
    expect(Math.sign(swipe.x)).toBe(1);
  });

  it('auto-camera stays put on a straight stick and turns toward a side stick', () => {
    expect(autoYawBehind(0.4, 0, 1, 0.1)).toBeCloseTo(0.4, 5);
    expect(autoYawBehind(0, 0, 0, 0.1)).toBe(0);
    const turned = autoYawBehind(0, 1, 0.2, 0.2);
    expect(turned).toBeGreaterThan(0);
    expect(turned).toBeLessThan(1.2);
  });

  it('D-pad down is the mount glyph', () => {
    expect(padGlyph(13)).toBe('↓');
    expect(padGlyph(12)).toBe('↑');
    expect(padGlyph(undefined)).toBe('');
  });
});
