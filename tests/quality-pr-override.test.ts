import { describe, it, expect } from 'vitest';
import { prOverride, profileFor } from '../client/src/render/quality';

describe('?pr= pixel ratio override (WD-1 device runs)', () => {
  it('parses a sane ratio and ignores junk', () => {
    expect(prOverride('?bench=1&pr=1.5')).toBe(1.5);
    expect(prOverride('?pr=3')).toBe(3);
    expect(prOverride('?pr=0.2')).toBeNull();
    expect(prOverride('?pr=9')).toBeNull();
    expect(prOverride('?pr=abc')).toBeNull();
    expect(prOverride('')).toBeNull();
  });
  it('without a location (tests / server) the profile is unchanged', () => {
    expect(profileFor('high', { software: false, saver: false, dpr: 3 }).pixelRatio).toBe(2);
    expect(profileFor('medium', { software: false, saver: false, dpr: 3 }).pixelRatio).toBe(1.5);
  });
});
