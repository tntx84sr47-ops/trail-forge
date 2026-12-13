/**
 * GFX-4 loot glow: pure rules (client/src/world/loot-glow-model.ts, no three.js).
 */
import { describe, expect, it } from 'vitest';
import { BEAM_HEX, beamFade, beamOpacity, dropGrade, glowLook, GRADE_HEX, PLAIN_RING } from '../client/src/world/loot-glow-model.ts';
import { readFileSync } from 'node:fs';

// items-art.ts pulls i18n (localStorage): read its GRADE_COLORS from the source instead of importing it
const GRADE_COLORS = (/GRADE_COLORS = \[([^\]]+)\]/.exec(readFileSync(new URL('../client/src/ui/panels/items-art.ts', import.meta.url), 'utf8'))?.[1] ?? '')
  .split(',')
  .map((s) => s.trim().replace(/'/g, ''));

describe('GFX-4 loot glow', () => {
  it('ring colours are exactly the item UI grade colours', () => {
    expect(GRADE_HEX.map((h) => '#' + h.toString(16).padStart(6, '0'))).toEqual([...GRADE_COLORS]);
  });

  it('a plain pile keeps today\'s ring and no beam; a unique item shows its grade', () => {
    expect(dropGrade({})).toBe(-1);
    expect(glowLook(-1)).toEqual({ grade: -1, ring: PLAIN_RING, ringOpacity: 0.55, beam: 0 });
    expect(dropGrade({ row: {} })).toBe(0);
    expect(dropGrade({ row: { g: 4 } })).toBe(4);
    expect(dropGrade({ row: { g: 9 } })).toBe(4);
  });

  it('beams only from Superior up, taller with every grade', () => {
    const beams = [0, 1, 2, 3, 4].map((g) => glowLook(g).beam);
    expect(beams[0]).toBe(0);
    expect(beams[1]).toBe(0);
    for (let g = 2; g < 4; g++) expect(beams[g + 1]!).toBeGreaterThan(beams[g]!);
  });

  it('the beam breathes but never goes out, and fades to nothing at the top', () => {
    for (const g of [2, 3, 4]) {
      const vals = Array.from({ length: 200 }, (_, i) => beamOpacity(g, i * 0.05));
      expect(Math.min(...vals)).toBeGreaterThan(0.15);
      expect(Math.max(...vals)).toBeLessThanOrEqual(0.6);
      expect(Math.max(...vals) - Math.min(...vals)).toBeGreaterThan(0.05);
    }
    expect(beamOpacity(4, 1)).toBeGreaterThan(beamOpacity(2, 1) * 1.1);
    expect(beamFade(1)).toBe(0);
    expect(beamFade(0.1)).toBeGreaterThan(beamFade(0.6));
  });
});

describe('GFX-4 beam colours', () => {
  const rgb = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const hue = (h: number) => {
    const [r, g, b] = rgb(h).map((c) => c / 255) as [number, number, number];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return 0;
    const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (x * 60 + 360) % 360;
  };
  const sat = (h: number) => { const c = rgb(h); return (Math.max(...c) - Math.min(...c)) / 255; };
  it('beams keep the grade hue (±20°) but are more saturated than the UI pastel', () => {
    for (let g = 2; g <= 4; g++) {
      const dh = Math.abs(hue(BEAM_HEX[g]!) - hue(GRADE_HEX[g]!));
      expect(Math.min(dh, 360 - dh)).toBeLessThan(20);
      expect(sat(BEAM_HEX[g]!)).toBeGreaterThan(sat(GRADE_HEX[g]!) + 0.2);
    }
  });
});
