/**
 * WORLD W113 BROOK-WEATHER — the pure part (shared/world/v1-brook.ts): the swell spreads the water (brookWaterAt with
 * a swell), the ponds count as water, dry ground does not; the swell follows the rain-puddle wetness clock; the print
 * layer's wet-feet store has a water lookup slot the brook fills.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BROOK_SWELL, brookWaterAt, swellHalf, v1BrooksOf } from '../shared/world/v1-brook.ts';
import { PUDDLE, wetnessStep } from '../client/src/render/world2/puddles-model.ts';
import { wetFeet } from '../client/src/render/world2/wet-feet.ts';

describe('W113 brook weather', () => {
  const g = createGame({ seed: 42, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const bs = v1BrooksOf(g.state);
  const b = bs[0]!;
  const i = Math.floor(b.pts.length / 2), p = b.pts[i]!, q = b.pts[i + 2]!;
  const L = Math.hypot(q.x - p.x, q.z - p.z), nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L;

  it('the swollen brook is wider: a spot just past the dry edge is in the water only in spate', () => {
    expect(swellHalf(2, 0)).toBe(1);
    expect(swellHalf(2, 1)).toBeCloseTo(1 + BROOK_SWELL.widthK, 6);
    expect(swellHalf(2, 5)).toBeCloseTo(swellHalf(2, 1), 6); // clamped
    const off = p.w / 2 + 0.1;
    expect(brookWaterAt(bs, p.x, p.z, 0)?.kind).toBe('brook');
    expect(brookWaterAt(bs, p.x + nx * off, p.z + nz * off, 0)).toBeNull();
    expect(brookWaterAt(bs, p.x + nx * off, p.z + nz * off, 1)?.kind).toBe('brook');
    expect(brookWaterAt(bs, p.x + nx * 12, p.z + nz * 12, 1)).toBeNull();
  });

  it('ponds are water too (any world with a pond on its brook)', () => {
    for (const seed of [1, 3, 7, 8, 14]) {
      const g2 = createGame({ seed, worldV: 1, mapId: 'moontrail' } as never);
      g2.tick(0.1);
      const pd = v1BrooksOf(g2.state).flatMap((x) => x.ponds)[0];
      if (!pd) continue;
      const hit = brookWaterAt(v1BrooksOf(g2.state), pd.cells[0]!.x, pd.cells[0]!.z, 0);
      expect(hit?.kind).toBe('pond');
      expect(hit?.pond).toBe(pd);
      return;
    }
    throw new Error('no probed seed has a pond');
  });

  it('the swell follows the rain-puddle clock: full after a storm, gone a while after', () => {
    let w = 0;
    for (let t = 0; t < PUDDLE.fillS.storm!; t += 0.5) w = wetnessStep(w, 'storm', 0.5);
    expect(w).toBeCloseTo(1, 5);
    for (let t = 0; t < PUDDLE.dryS / 2; t += 0.5) w = wetnessStep(w, 'clear', 0.5);
    expect(w).toBeGreaterThan(0.4);
    expect(w).toBeLessThan(0.6);
  });

  it('the wet-feet store has the water slot the brook layer fills (empty until a brook is drawn)', () => {
    expect('water' in wetFeet).toBe(true);
    expect(wetFeet.water).toBeNull();
  });
});
