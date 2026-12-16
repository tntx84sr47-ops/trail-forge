import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types.ts';
import { ALONG, anchorType, pileLayout, workYards, yardKey, YARD_OUT, WORK_SCALE } from '../client/src/world/work-yard-model.ts';

const village = (id: string, x: number, buildings: { id: string; type: string }[]) => ({
  id,
  center: { x, z: 0 },
  radius: 20,
  buildings: buildings.map((b, i) => ({ ...b, x: x + i * 8, z: 5, rot: 0 })),
});
const world = (prod: unknown) =>
  ({
    villages: [
      village('meadow', 0, [{ id: 'm-hall', type: 'hall' }, { id: 'm-ws', type: 'workshop' }, { id: 'm-forge', type: 'forge' }]),
      village('ridge', 500, [{ id: 'r-ws', type: 'workshop' }]),
      village('young', 900, [{ id: 'y-hearth', type: 'hearth' }, { id: 'y-wh', type: 'warehouse' }]),
    ],
    market: { prod },
  }) as unknown as GameState;

describe('GFX-25 the workshop yard shows the job', () => {
  it('inputs held by jobs and the output waiting in boxes, per site, at the right building', () => {
    const st = world({
      jobs: [
        { site: 'sawmill:meadow', res: { wood: 30 } },
        { site: 'sawmill:meadow', res: { wood: 10 } },
        { site: 'smelter:meadow', res: { ore: 4 }, side: { charcoal: 2 } },
      ],
      box: { p1: { 'sawmill:meadow': { plank: 12 } }, p2: { 'sawmill:meadow': { plank: 8 }, 'kiln:ridge': { charcoal: 5 } } },
    });
    const ys = workYards(st);
    const ws = ys.find((a) => a.id === 'm-ws')!;
    expect(ws.piles).toEqual([{ site: 'sawmill:meadow', kind: 'sawmill', inp: [{ id: 'wood', qty: 40 }], out: [{ id: 'plank', qty: 20 }] }]);
    const forge = ys.find((a) => a.id === 'm-forge')!;
    expect(forge.piles[0].inp).toEqual([{ id: 'ore', qty: 4 }, { id: 'charcoal', qty: 2 }]);
    // Ridge has no forge: the kiln falls back to its workshop.
    expect(ys.find((a) => a.id === 'r-ws')!.piles[0].kind).toBe('kiln');
    expect(anchorType('kiln')).toBe('forge');
    // A young village with neither: the warehouse yard.
    const young = workYards(world({ jobs: [{ site: 'sawmill:young', res: { wood: 5 } }] }));
    expect(young.map((a) => [a.id, a.type])).toEqual([['y-wh', 'warehouse']]);
    expect(anchorType('bakery')).toBe('workshop');
  });

  it('nothing to show → nothing drawn; far villages are left out', () => {
    expect(workYards(world(undefined))).toEqual([]);
    expect(workYards(world({ jobs: [{ site: 'sawmill:meadow', res: { wood: 0 } }], box: { p1: { 'sawmill:meadow': {} } } }))).toEqual([]);
    const st = world({ jobs: [{ site: 'sawmill:meadow', res: { wood: 3 } }, { site: 'kiln:ridge', res: { wood: 3 } }] });
    expect(workYards(st, { x: 0, z: 0, r: 40 }).map((a) => a.id)).toEqual(['m-ws']);
  });

  it('the input pile shrinks and the output pile grows as units finish', () => {
    const at = (left: number, made: number) => {
      const [a] = workYards(world({ jobs: left ? [{ site: 'sawmill:meadow', res: { wood: left } }] : [], box: made ? { p1: { 'sawmill:meadow': { plank: made } } } : {} }));
      const ps = pileLayout(a.piles[0]);
      return { inp: ps.filter((p) => p.z < 0).length, out: ps.filter((p) => p.z > 0).length };
    };
    const start = at(40, 0);
    const mid = at(10, 60);
    const end = at(0, 80);
    expect(start.out).toBe(0);
    expect(start.inp).toBeGreaterThan(mid.inp);
    expect(mid.out).toBeGreaterThan(0);
    expect(end).toEqual({ inp: 0, out: expect.any(Number) });
    expect(end.out).toBeGreaterThanOrEqual(mid.out);
    // Piles stand out from the wall, input on one side and output on the other, on the ground.
    for (const p of pileLayout(workYards(world({ jobs: [{ site: 'sawmill:meadow', res: { wood: 9 } }], box: { p1: { 'sawmill:meadow': { plank: 9 } } } }))[0].piles[0])) {
      expect(Math.abs(p.x - YARD_OUT)).toBeLessThan(1);
      expect(Math.abs(Math.abs(p.z) - ALONG * WORK_SCALE)).toBeLessThan(1);
      expect(p.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('the key changes with what the piles look like, not with every unit', () => {
    const k = (wood: number) => yardKey(workYards(world({ jobs: [{ site: 'sawmill:meadow', res: { wood } }] })));
    expect(k(40)).toBe(k(39));
    expect(k(40)).not.toBe(k(2));
    expect(k(2)).not.toBe(yardKey([]));
  });
});
