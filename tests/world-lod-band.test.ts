/**
 * WORLD W-A1 — distance switches with a dead band: a building at a LOD edge or at the draw-set edge no longer flips
 * every frame as you stand or walk along it (owner: "distant doors / houses strobe").
 */
import { describe, expect, it } from 'vitest';
import { bandKeep, bandLevel, LOD_BAND } from '../client/src/world/lod-band.ts';

const E = [40, 80];

describe('LOD band', () => {
  it('first look is the plain level; switches only past the band', () => {
    expect(bandLevel(undefined, 39, E)).toBe(0);
    expect(bandLevel(undefined, 41, E)).toBe(1);
    expect(bandLevel(undefined, 81, E)).toBe(2);
    // going out: full stays full up to 40·1.12 = 44.8
    expect(bandLevel(0, 44, E)).toBe(0);
    expect(bandLevel(0, 45, E)).toBe(1);
    // coming in: mid stays mid down to 40·0.88 = 35.2
    expect(bandLevel(1, 36, E)).toBe(1);
    expect(bandLevel(1, 35, E)).toBe(0);
    // a jump across two bands (teleport) lands right away
    expect(bandLevel(0, 200, E)).toBe(2);
    expect(bandLevel(2, 5, E)).toBe(0);
    expect(bandLevel(2, 75, E)).toBe(2); // 80·0.88 = 70.4
    expect(bandLevel(2, 70, E)).toBe(1);
  });

  it('walking back and forth over an edge: one switch, not a strobe', () => {
    for (const edge of E) {
      let lvl: number | undefined;
      let flips = 0;
      for (let i = 0; i < 600; i++) {
        const d = edge + Math.sin(i * 0.37) * edge * LOD_BAND * 0.8; // wobble inside the band
        const n = bandLevel(lvl, d, E);
        if (lvl !== undefined && n !== lvl) flips++;
        lvl = n;
      }
      expect(flips, `edge ${edge}`).toBe(0);
    }
  });

  it('draw set: sticky at maxD and at the cap; nearer newcomers still get in', () => {
    const mk = (pairs: [string, number][]) => pairs.map(([id, d]) => ({ id, d }));
    // at the distance edge
    expect(bandKeep(mk([['a', 165]]), new Set(['a']), 160, 5).map((x) => x.id)).toEqual(['a']);
    expect(bandKeep(mk([['a', 165]]), new Set(), 160, 5)).toEqual([]);
    expect(bandKeep(mk([['a', 180]]), new Set(['a']), 160, 5)).toEqual([]);
    // at the cap: b (shown, 100) is not swapped for c (fresh, 95: only 5 % nearer)
    let r = bandKeep(mk([['a', 10], ['b', 100], ['c', 95]]), new Set(['a', 'b']), 160, 2).map((x) => x.id);
    expect(r).toEqual(['a', 'b']);
    // but c at 50 (half the distance) takes the place
    r = bandKeep(mk([['a', 10], ['b', 100], ['c', 50]]), new Set(['a', 'b']), 160, 2).map((x) => x.id);
    expect(r).toEqual(['a', 'c']);
    // two buildings swapping ranks as you walk: no churn
    let shown = new Set<string>();
    let changes = 0;
    for (let i = 0; i < 400; i++) {
      const w = Math.sin(i * 0.2) * 3;
      const list = mk([['near', 20], ['p', 100 + w], ['q', 100 - w]]);
      const out = new Set(bandKeep(list, shown, 160, 2).map((x) => x.id));
      if (i > 0 && [...out].some((id) => !shown.has(id))) changes++;
      shown = out;
    }
    expect(changes).toBe(0);
    expect(bandKeep(mk([['a', 1]]), new Set(), 160, 0)).toEqual([]);
  });
});
