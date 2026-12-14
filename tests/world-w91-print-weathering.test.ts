/* WORLD W91 PRINT-WEATHERING: pure rules (client/src/render/world2/snow-tracks-model.ts imports no three). */
import { describe, expect, it } from 'vitest';
import { TRACKS, WEAR, printGone, shoreAt, washAt, wearRate, type WaterProbe } from '../client/src/render/world2/snow-tracks-model.ts';

// a straight lake edge: water (surface y 0) for x < 0, dry beach rising 0.1 m per metre for x ≥ 0
const lake: WaterProbe = (x) => (x < 0 ? 0 : null);
const beachY = (x: number) => x * 0.1;

describe('W91 print weathering', () => {
  it('only the strip right at the water line is the swash zone; the rest of the beach keeps its prints', () => {
    expect(washAt(0.5, 0, beachY(0.5), lake)).toBe(true);
    expect(washAt(1.2, 0, beachY(1.2), lake)).toBe(true);
    expect(washAt(2.5, 0, beachY(2.5), lake)).toBe(false);
    expect(shoreAt(2.5, 0, beachY(2.5), lake)).toBe(true); // still a shore that takes prints
    // a high bank right at the water is not washed
    expect(washAt(0.5, 0, 0.8, lake)).toBe(false);
  });

  it('waves wash a print out in seconds; clear weather keeps the normal 2.5 min', () => {
    const life = TRACKS.holdS + TRACKS.fadeS;
    expect(wearRate(false, 'clear')).toBe(1);
    expect(wearRate(false, 'fog')).toBe(1);
    expect(life / wearRate(true, 'clear')).toBeLessThan(10);
    let age = 0;
    for (let t = 0; t < 8; t += 0.1) age += 0.1 * wearRate(true, 'clear');
    expect(printGone(age)).toBe(true);
  });

  it('rain wears prints faster, a storm faster still; the swash zone stays fastest', () => {
    expect(wearRate(false, 'rain')).toBe(WEAR.rain);
    expect(wearRate(false, 'storm')).toBeGreaterThan(wearRate(false, 'rain'));
    expect(wearRate(false, 'rain')).toBeGreaterThan(1);
    expect(wearRate(true, 'storm')).toBe(WEAR.wash);
  });
});
