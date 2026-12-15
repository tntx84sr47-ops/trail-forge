import { describe, expect, it } from 'vitest';
import { bursts, flashAt, FLASH_TIME, GLINT_TIME, glintAt, momentOf, stuffOf } from '../client/src/fx/item-moment-model.ts';

describe('GFX-22 item moments in the world (model)', () => {
  it('a repair toast is a repair moment, the three break toasts are break moments, other toasts are nothing', () => {
    expect(momentOf({ type: 'toast', key: 'toast.repaired', args: { item: 'axe', dur: 60, max: 60 } }, 'p1')?.kind).toBe('repair');
    for (const key of ['toast.item_broke', 'toast.tool_broken', 'toast.tool_broken_family']) expect(momentOf({ type: 'toast', key, args: { item: 'pick' } }, 'p1')?.kind).toBe('break');
    expect(momentOf({ type: 'toast', key: 'toast.wear25', args: { item: 'axe' } }, 'p1')).toBeNull();
    expect(momentOf({ type: 'toast', key: 'toast.crafted_grade', args: { item: 'axe' } }, 'p1')).toBeNull();
    expect(momentOf({ type: 'gatherHit' }, 'p1')).toBeNull();
    expect(momentOf({ type: 'toast', key: 'toast.repaired' }, 'p1')).toBeNull(); // no item: nothing to show
  });

  it('only the local hero: another member\'s repair is not drawn on my hands', () => {
    const ev = { type: 'toast', key: 'toast.repaired', args: { item: 'axe' } };
    expect(momentOf({ ...ev, pid: 'p2' }, 'p1')).toBeNull();
    expect(momentOf({ ...ev, pid: 'p1' }, 'p1')).not.toBeNull();
  });

  it('what the thing is made of decides what flies: metal sparks / bits, wood chips, cloth dust; family-friendly kinds only', () => {
    expect(stuffOf('axe')).toBe('metal');
    expect(stuffOf('pick')).toBe('metal');
    expect(stuffOf('bow')).toBe('wood');
    expect(stuffOf('canvas_coat')).toBe('cloth');
    expect(stuffOf('waxed_boots')).toBe('cloth');
    expect(bursts('repair', 'metal').map((b) => b.k)).toContain('spark');
    expect(bursts('break', 'wood').map((b) => b.k)).toContain('wood');
    expect(bursts('break', 'metal').map((b) => b.k)).toContain('stone');
    const allowed = new Set(['spark', 'star', 'dust', 'wood', 'stone']);
    for (const k of ['repair', 'break'] as const) for (const s of ['metal', 'wood', 'cloth'] as const) for (const b of bursts(k, s)) {
      expect(allowed.has(b.k)).toBe(true);
      expect(b.n).toBeGreaterThan(0);
      expect(b.n).toBeLessThanOrEqual(14); // well inside the low-quality particle budget (200)
    }
  });

  it('the glint runs grip → tip once and fades in and out; the break puff grows and fades', () => {
    expect(glintAt(0).a).toBeCloseTo(0, 5);
    expect(glintAt(GLINT_TIME / 2).a).toBeCloseTo(1, 5);
    expect(glintAt(GLINT_TIME / 4).u).toBeLessThan(glintAt(GLINT_TIME * 0.75).u);
    expect(glintAt(GLINT_TIME).a).toBe(0);
    expect(flashAt(0).a).toBeGreaterThan(flashAt(FLASH_TIME / 2).a);
    expect(flashAt(0).s).toBeLessThan(flashAt(FLASH_TIME * 0.9).s);
    expect(flashAt(FLASH_TIME).a).toBe(0);
    expect(momentOf({ type: 'toast', key: 'toast.repaired', args: { item: 'axe' } }, 'a')!.glint).toBe(GLINT_TIME);
    expect(momentOf({ type: 'toast', key: 'toast.item_broke', args: { item: 'axe' } }, 'a')!.flash).toBe(FLASH_TIME);
  });
});
