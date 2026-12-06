import { describe, expect, it } from 'vitest';
import { clampUiScale, UI_SCALE_MAX, UI_SCALE_MIN } from '../client/src/input/ui-scale.ts';

describe('UI scale', () => {
  it('clamps to the allowed range and rounds to 1 %', () => {
    expect(clampUiScale(0.1)).toBe(UI_SCALE_MIN);
    expect(clampUiScale(9)).toBe(UI_SCALE_MAX);
    expect(clampUiScale(1.234)).toBe(1.23);
  });
  it('garbage means 1', () => {
    expect(clampUiScale(NaN)).toBe(1);
    expect(clampUiScale(Infinity)).toBe(1);
  });
});
