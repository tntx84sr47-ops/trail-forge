import { describe, expect, it } from 'vitest';
import { MUD, TRACKS, dryingFor, muddy, onFloor, rainy } from '../client/src/render/world2/snow-tracks-model.ts';

describe('W90 MUD-TRACKS rules', () => {
  it('rain and storm soften the ground; clear and fog do not', () => {
    expect(rainy('rain')).toBe(true);
    expect(rainy('storm')).toBe(true);
    expect(rainy('clear')).toBe(false);
    expect(rainy('fog')).toBe(false);
    expect(rainy(undefined)).toBe(false);
  });

  it('a world that never saw rain is dry; rain resets the clock; the ground stays soft for MUD.dampS', () => {
    expect(muddy(dryingFor(Infinity, 'clear', 0.016))).toBe(false);
    let t = dryingFor(Infinity, 'rain', 0.016);
    expect(t).toBe(0);
    expect(muddy(t)).toBe(true);
    for (let s = 0; s < MUD.dampS - 1; s++) t = dryingFor(t, 'clear', 1);
    expect(muddy(t)).toBe(true);
    t = dryingFor(t, 'clear', 2);
    expect(muddy(t)).toBe(false);
    expect(muddy(dryingFor(t, 'storm', 1))).toBe(true);
  });

  it('floors (foundation / stairs) take no mud; walls and open ground around them do', () => {
    const builds = [{ id: 'foundation', x: 10, z: 10 }, { id: 'stairs', x: 20, z: 0 }, { id: 'wall', x: 0, z: 0 }];
    expect(onFloor(10.9, 9.2, builds)).toBe(true);
    expect(onFloor(20, 1, builds)).toBe(true);
    expect(onFloor(0, 0, builds)).toBe(false);
    expect(onFloor(11.5, 10, builds)).toBe(false);
  });

  it('mud reads as wet earth: dark brown, darker than the cool snow dent', () => {
    const [r, g, b] = MUD.tint;
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(r + g + b).toBeLessThan(TRACKS.snowTint.reduce((a, c) => a + c, 0));
    expect(MUD.minUp).toBeGreaterThan(0.75); // stricter than the shore's steep limit: a wet slope sheds, not prints
  });
});
