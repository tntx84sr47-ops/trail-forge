/* S-eda009a — the Fire ring shows the bow's full-draw fraction while drawn, then the bowstring's colour at full draw
   (warm white steady, red shaking). The sling spin arc (S-a6f7513) is unchanged. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { spinArc, BOW_DRAW, BOW_SHAKE, SPIN_PERFECT, SPIN_COLOR } from '../client/src/combat/fire-ring.ts';
import { drawFrac, fullDraw, steadiness, shakeAfter } from '../shared/combat/bow-draw.ts';

const bow = (t: number, m = 0) => ({ spinning: false, p: 0, perfect: false, drawing: true, d: drawFrac(t, m), steady: steadiness(t, m) });

describe('S-eda009a bow draw on the Fire ring', () => {
  it('fills with the draw, light blue until full', () => {
    const a = spinArc(bow(fullDraw(0) / 2))!;
    expect(a.f).toBeCloseTo(0.5, 5);
    expect(a.color).toBe(BOW_DRAW);
  });

  it('at full draw: gold just after, warm white once steady, red when the arm shakes', () => {
    expect(spinArc(bow(fullDraw(0) + 0.05))!.color).toBe(SPIN_COLOR);
    const steady = spinArc(bow(fullDraw(0) + 1.2))!;
    expect(steady.f).toBe(1);
    expect(steady.color).toBe(SPIN_PERFECT);
    expect(spinArc(bow(fullDraw(0) + shakeAfter(0) + 2))!.color).toBe(BOW_SHAKE);
  });

  it('the sling and the idle hand keep their old answers', () => {
    expect(spinArc({ spinning: true, p: 0.5, perfect: false, drawing: false, d: 0 })).toEqual({ f: 0.5, color: SPIN_COLOR });
    expect(spinArc({ spinning: false, p: 0, perfect: false, drawing: false, d: 0 })).toBeNull();
  });

  it('the colours follow the bowstring thresholds in sling-charge.ts', () => {
    const src = readFileSync('client/src/combat/sling-charge.ts', 'utf8');
    expect(src).toMatch(/st > 1\.02 \? 0xff6a50 : st < 0\.56 \? 0xfff6d8/);
  });
});
