// LIVEOPS S-d911d1c: a second tap on the active broken hotbar slot opens the repair overlay.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from 'vitest';
import { repairKeyOnTap } from '../client/src/ui/hotbar-broken.ts';

describe('S-d911d1c repairKeyOnTap', () => {
  const st = { hotbar: ['pick', 'axe', null], inventory: [{ id: 'pick', dur: 0, uid: 'p1' }, { id: 'axe', dur: 30, uid: 'a1' }], toolDurability: {} };
  it('the first tap on a broken slot only selects it (no window mid-play)', () => {
    expect(repairKeyOnTap(st, 0, false)).toBeNull();
  });
  it('a tap on the already active broken slot opens repair with its bag row preselected', () => {
    expect(repairKeyOnTap(st, 0, true)).toBe('u:p1');
  });
  it('a working tool never opens repair, however often it is tapped', () => {
    expect(repairKeyOnTap(st, 1, true)).toBeNull();
    expect(repairKeyOnTap(st, 2, true)).toBeNull();
  });
  it('a broken starting tool without a bag row opens repair with that starting tool chosen', () => {
    expect(repairKeyOnTap({ hotbar: ['axe'], inventory: [], toolDurability: { axe: 0 } }, 0, true)).toBe('t:axe');
  });
});

import { starterRepairTargets } from '../client/src/ui/starter-repair.ts';
describe('S-d911d1c starterRepairTargets', () => {
  const base = { inventory: [] as any[], toolDurability: { axe: 0, pick: 100, sickle: 40, hammer: 100 } } as any;
  it('worn starting tools are listed with a tool ref (shared repair accepts it); untouched ones are not', () => {
    expect(starterRepairTargets(base)).toEqual([
      { key: 't:axe', ref: { tool: 'axe' }, id: 'axe', g: 0, dur: 0, max: 100, where: 'bag' },
      { key: 't:sickle', ref: { tool: 'sickle' }, id: 'sickle', g: 0, dur: 40, max: 100, where: 'bag' },
    ]);
  });
  it('a crafted axe in hand carries the wear itself: no starter row for it', () => {
    expect(starterRepairTargets({ ...base, inventory: [{ id: 'axe', qty: 1, uid: 'x', eq: 1, dur: 10 }] }).map((r) => r.id)).toEqual(['sickle']);
  });
});
