/**
 * G219: minimap haul marker style from packDestPhase.
 */
import { describe, it, expect } from 'vitest';
import { packMinimapHaulStyle } from '../shared/pack-dest-guide.ts';

describe('G219 minimap haul phase style', () => {
  it('keeps travel baseline smaller than near/ready', () => {
    const travel = packMinimapHaulStyle('travel');
    const near = packMinimapHaulStyle('near');
    const ready = packMinimapHaulStyle('ready');
    expect(travel.r).toBe(4);
    expect(near.r).toBeGreaterThan(travel.r);
    expect(ready.r).toBeGreaterThan(near.r);
    expect(ready.fill).toBe('#ffe08a');
    expect(ready.tip).toBeGreaterThan(travel.tip);
  });

  it('treats null like travel', () => {
    expect(packMinimapHaulStyle(null).r).toBe(4);
    expect(packMinimapHaulStyle(undefined).stroke).toBe('#a87830');
  });
});
