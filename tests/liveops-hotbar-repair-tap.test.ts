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

