/**
 * Agent04 independent regression for ITEMS owner review; intentionally fails on
 * the original full-bag predicate. Run only on an approved private checkout:
 * TF_AGENT04_PICKUP=1 npx vitest run tests/agent04-pickup-capacity.test.ts
 * Fixtures exercise the real pickupDrops helper, not a generated world or UI.
 */
import { describe, expect, it } from 'vitest';
import { pickupDrops } from '../shared/drop-pickup.ts';
import type { GameState, GameEvent, InvStack } from '../shared/types.ts';

const suite = process.env.TF_AGENT04_PICKUP === '1' ? describe : describe.skip;

function fixture(inventory: InvStack[], cap: number, item: string) {
  const s = {
    activeId: 'p1',
    player: { position: { x: 0, z: 0 } },
    inventory,
    drops: [{ id: 'd1', item, qty: 1, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, t: 1 }],
  } as unknown as GameState;
  const events: GameEvent[] = [];
  const step = () => pickupDrops(s, { events, bagCap: () => cap });
  return { s, step };
}

suite('Agent04: ground pickup preserves bag row capacity', () => {
  for (const g of [0, 2] as const) {
    it(`plain vegetable drop does not merge into grade ${g} when full`, () => {
      const f = fixture([{ id: 'vegetables', qty: 2, g }], 1, 'vegetables');
      f.step();
      expect(f.s.inventory).toEqual([{ id: 'vegetables', qty: 2, g }]);
      expect(f.s.drops).toHaveLength(1);
      // Once the graded row is consumed, the same original drop is collectible.
      f.s.inventory.length = 0;
      f.step();
      f.step();
      expect(f.s.inventory).toEqual([{ id: 'vegetables', qty: 1 }]);
      expect(f.s.drops).toHaveLength(0);
    });
  }

  it('plain existing row still merges while the bag is full', () => {
    const f = fixture([{ id: 'vegetables', qty: 2 }], 1, 'vegetables');
    f.step();
    expect(f.s.inventory).toEqual([{ id: 'vegetables', qty: 3 }]);
    expect(f.s.drops).toHaveLength(0);
  });

  it('free row permits a separate plain stack without erasing the grade', () => {
    const f = fixture([{ id: 'vegetables', qty: 2, g: 2 }], 2, 'vegetables');
    f.step();
    expect(f.s.inventory).toEqual([{ id: 'vegetables', qty: 2, g: 2 }, { id: 'vegetables', qty: 1 }]);
    expect(f.s.drops).toHaveLength(0);
  });

  it('a unique axe is not a mergeable plain axe row', () => {
    const axe: InvStack = { id: 'axe', qty: 1, uid: 'u1', g: 0, dur: 100 };
    const f = fixture([axe], 1, 'axe');
    f.step();
    expect(f.s.inventory).toEqual([axe]);
    expect(f.s.drops).toHaveLength(1);
  });
});
