import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { bundleX, freightKey, freightSpots, BUNDLES_MAX, BUNDLE_STEP } from '../client/src/world/freight-wait-model.ts';
import { tagColor } from '../client/src/world/hub-crates-model.ts';

const vil = (id: string, x: number, z: number, types = ['hearth', 'warehouse']) => ({
  id, center: { x, z }, radius: 20, buildings: types.map((type, i) => ({ id: `${id}-${type}`, type, x: x + i * 8, z, rot: 0.3 })),
});
const world = (jobs: unknown[]) => ({ villages: [vil('meadow', 0, 0), vil('ridge', 300, 400), vil('lake', -500, 0, ['market'])], market: { fr: { seq: 9, jobs } } }) as unknown as GameState;
const job = (id: string, from: string, dest: string, item: string, goods: number, extra: Record<string, unknown> = {}) => ({ id, by: 'p1', from, dest, item, qty: goods, goods, pay: 10, col: 0, esc: 10, t: 0, exp: 999, dur: 600, ...extra });

describe('GFX-32 freight waits for a hauler', () => {
  it('untaken jobs with goods at their from-village by its hearth; taken, empty and gear jobs left out; the arrow points to dest', () => {
    const st = world([
      job('F1', 'meadow', 'ridge', 'wood', 20),
      job('F2', 'meadow', 'lake', 'stone', 5, { by: 'p2' }),
      job('F3', 'meadow', 'ridge', 'plank', 8, { hauler: 'p2', goods: 0 }),
      job('F4', 'meadow', 'ridge', 'plank', 0),
      job('F5', 'meadow', 'ridge', 'axe', 1),
      job('F6', 'lake', 'meadow', 'rope', 3),
    ]);
    const s = freightSpots(st);
    const m = s.find((x) => x.v === 'meadow')!;
    expect(m.id).toBe('meadow-hearth');
    expect(m.jobs.map((j) => [j.id, j.item, j.qty])).toEqual([['F1', 'wood', 20], ['F2', 'stone', 5]]);
    expect(m.jobs[0].dx).toBeCloseTo(0.6, 2);
    expect(m.jobs[0].dz).toBeCloseTo(0.8, 2);
    expect(m.jobs[1].dx).toBeCloseTo(-1);
    expect(m.jobs[1].color).toBe(tagColor('p2'));
    expect(s.find((x) => x.v === 'lake')!.id).toBe('lake-market'); // no hearth → the next building
    expect(freightSpots(st, { x: 0, z: 0, r: 50 }).map((x) => x.v)).toEqual(['meadow']);
  });

  it('no freight → nothing; at most BUNDLES_MAX per village, centred row', () => {
    expect(freightSpots(world([]))).toEqual([]);
    expect(freightSpots({ villages: [] } as unknown as GameState)).toEqual([]);
    const many = Array.from({ length: 7 }, (_, i) => job(`F${i}`, 'meadow', 'ridge', 'wood', 3 + i));
    const s = freightSpots(world(many))[0];
    expect(s.jobs.length).toBe(BUNDLES_MAX);
    const xs = s.jobs.map((_, i) => bundleX(i, s.jobs.length));
    expect(xs[0] + xs[xs.length - 1]).toBeCloseTo(0);
    expect(xs[1] - xs[0]).toBeCloseTo(BUNDLE_STEP);
  });

  it('the key follows the jobs and their look, not the pay', () => {
    const a = freightSpots(world([job('F1', 'meadow', 'ridge', 'wood', 20)]));
    expect(freightKey(a)).toBe(freightKey(freightSpots(world([job('F1', 'meadow', 'ridge', 'wood', 20, { pay: 99 })]))));
    expect(freightKey(a)).not.toBe(freightKey(freightSpots(world([job('F1', 'meadow', 'lake', 'wood', 20)]))));
    expect(freightKey(a)).not.toBe(freightKey(freightSpots(world([job('F1', 'meadow', 'ridge', 'wood', 1)]))));
  });
});
