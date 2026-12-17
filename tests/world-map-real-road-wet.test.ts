/** WORLD MAP-REAL-32 — weather on the roads: soak fast, dry slowly, step levels, mud colours, puddle glints. */
import { afterEach, describe, expect, it } from 'vitest';
import { DRY_TAU, mudColours, puddleSpots, roadWet, roadWetStep, SOAK_TAU, trackRoadWet, wetLevel } from '../client/src/ui/panels/map-road-wet.ts';

describe('MAP-REAL-32 weather on the roads', () => {
  afterEach(() => {
    roadWet.w = 0;
    roadWet.last = 0;
  });
  it('rain soaks a road within half a minute; it dries over minutes; a storm soaks it fully', () => {
    let w = 0;
    for (let t = 0; t < 30; t++) w = roadWetStep(w, 'rain', 1);
    expect(w).toBeGreaterThan(0.55);
    expect(w).toBeLessThanOrEqual(0.75);
    for (let t = 0; t < 60; t++) w = roadWetStep(w, 'storm', 1);
    expect(w).toBeGreaterThan(0.95);
    let dry = w;
    for (let t = 0; t < 60; t++) dry = roadWetStep(dry, 'clear', 1);
    expect(dry).toBeGreaterThan(0.7); // a minute after the storm it is still muddy
    for (let t = 0; t < 900; t++) dry = roadWetStep(dry, 'clear', 1);
    expect(dry).toBeLessThan(0.05);
    expect(SOAK_TAU).toBeLessThan(DRY_TAU);
    expect(roadWetStep(0.5, 'unknown', 0)).toBe(0.5);
  });
  it('levels and colours: dry is the MAP-REAL-31 cart road, soaked is darker', () => {
    expect([0, 0.3, 0.6, 0.9].map(wetLevel)).toEqual([0, 1, 2, 3]);
    expect(mudColours(0)).toEqual({ band: 'rgba(112,82,46,.85)', top: 'rgba(214,184,132,.95)' });
    const wet = mudColours(3);
    expect(wet.band).toBe('rgba(70,50,30,.85)');
    expect(wet.top).toBe('rgba(128,104,74,.95)');
  });
  it('puddles only when muddy, more when soaked, alternating in the two ruts', () => {
    const line = [{ x: 0, y: 0 }, { x: 200, y: 0 }];
    expect(puddleSpots(line, 1)).toEqual([]);
    const two = puddleSpots(line, 2, 20);
    const three = puddleSpots(line, 3, 20);
    expect(two.length).toBe(10);
    expect(three.length).toBeGreaterThan(two.length);
    expect(Math.sign(two[0]!.y)).toBe(-Math.sign(two[1]!.y));
    for (const p of two) expect(p.x).toBeGreaterThanOrEqual(0);
  });
  it('the session tracker steps with real time (clamped) and starts dry', () => {
    roadWet.w = 0;
    roadWet.last = 0;
    expect(trackRoadWet('storm', 100)).toBe(0); // the first call only sets the clock
    expect(trackRoadWet('storm', 130)).toBeGreaterThan(0.7);
    expect(trackRoadWet('clear', 10_000)).toBeGreaterThan(0.6); // a long gap counts as at most a minute
  });
});
