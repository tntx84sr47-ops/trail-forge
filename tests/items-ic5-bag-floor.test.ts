/**
 * ITEMS I-C5 — gear UI honesty: bag slots stay fractional internally (create-game bagCap floors the total), and every
 * place that shows a bag's slots shows the floored value, so the number the player sees is the number that works.
 */
import { describe, expect, it } from 'vitest';
import { GEAR } from '../shared/data.ts';
import { statMult, type Grade } from '../shared/quality.ts';
import { gearSheet, gearTotal } from '../shared/tool-sheet.ts';
import { itemTip } from '../shared/item-tip.ts';

const bags = Object.keys(GEAR).filter((id) => ((GEAR as Record<string, { bagSlots?: number }>)[id]!.bagSlots ?? 0) > 0);

describe('I-C5 bag slots shown = bag slots that work', () => {
  it('there are bags whose graded value is fractional (the case this guards)', () => {
    expect(bags.length).toBeGreaterThan(0);
    const base = (GEAR as Record<string, { bagSlots: number }>)[bags[0]!]!.bagSlots;
    expect(Number.isInteger(base * statMult(4, 1, 1))).toBe(false);
  });

  it('a bag worn alone: tooltip, sheet "now" and every grade column equal what the bag cap adds', () => {
    for (const id of bags)
      for (let g = 0 as Grade; g <= 4; g = (g + 1) as Grade) {
        const slot = (GEAR as Record<string, { slot: string }>)[id]!.slot;
        const works = gearTotal({ equipment: { [slot]: id }, equipQ: { [slot]: { g, dur: 10 } } } as never, 'bagSlots');
        const tip = itemTip({ id: id as never, qty: 1, g, dur: 10 }).gear!.bagSlots;
        const sheet = gearSheet(id, { g, dur: 10 })!.stats.find((s) => s.key === 'bagSlots')!;
        expect(tip, `${id} g${g} tooltip`).toBe(works);
        expect(sheet.now, `${id} g${g} sheet`).toBe(works);
        expect(sheet.byGrade[g], `${id} g${g} column`).toBe(works);
        for (const v of sheet.byGrade) expect(Number.isInteger(v)).toBe(true);
      }
  });

  it('a broken bag shows and gives 0 (kept, repairable)', () => {
    const id = bags[0]!;
    const slot = (GEAR as Record<string, { slot: string }>)[id]!.slot;
    expect(itemTip({ id: id as never, qty: 1, g: 4, dur: 0 }).gear!.bagSlots).toBe(0);
    expect(gearTotal({ equipment: { [slot]: id }, equipQ: { [slot]: { g: 4, dur: 0 } } } as never, 'bagSlots')).toBe(0);
  });
});
