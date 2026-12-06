/**
 * ITEMS I-A3 — tooltip data (shared/item-tip.ts) comes from the same tables as the rules: weight, durability / grade, gear,
 * food use, and the right-click quick action matches the card's main button.
 */
import { describe, it, expect } from 'vitest';
import { itemTip } from '../shared/item-tip.ts';
import { unitWeight } from '../shared/weight.ts';
import { itemMax } from '../shared/repair.ts';
import { ITEMS, GEAR } from '../shared/data.ts';

describe('I-A3 item tooltip data', () => {
  it('plain resource: kind, weight each and total, no grade / condition, no quick action', () => {
    const t = itemTip({ id: 'wood' as never, qty: 12 });
    expect(t.kind).toBe('res');
    expect(t.unitKg).toBe(unitWeight('wood'));
    expect(t.totalKg).toBeCloseTo(unitWeight('wood') * 12, 1);
    expect(t.grade).toBeNull();
    expect(t.dur).toBeNull();
    expect(t.quick).toBeNull();
  });

  it('durable tool: grade, condition against the graded max, broken is reported (and repairable), quick = hotbar', () => {
    const t = itemTip({ id: 'axe' as never, qty: 1, g: 2, dur: 0 });
    expect(t.kind).toBe('tool');
    expect(t.grade).toBe(2);
    expect(t.max).toBe(itemMax('axe', 2));
    expect(t.wear).toBe('broken');
    expect(t.quick).toBe('hotbar');
    const full = itemTip({ id: 'axe' as never, qty: 1 });
    expect(full.dur).toBe(full.max);
    expect(full.wear).toBe('ok');
  });

  it('gear shows its stats and quick = wear; food shows its effect and quick = use', () => {
    const gearId = Object.keys(GEAR).find((id) => (GEAR[id]!.armor ?? 0) > 0)!;
    const g = itemTip({ id: gearId as never, qty: 1 });
    expect(g.kind).toBe('gear');
    expect(g.gear!.armor).toBe(GEAR[gearId]!.armor);
    expect(g.quick).toBe('equip');
    const foodId = Object.keys(ITEMS).find((id) => (ITEMS as Record<string, { use?: { hunger?: number } }>)[id]!.use?.hunger)!;
    const f = itemTip({ id: foodId as never, qty: 3 });
    expect(f.kind).toBe('food');
    expect(f.use!.hunger).toBeGreaterThan(0);
    expect(f.quick).toBe('use');
  });
});
