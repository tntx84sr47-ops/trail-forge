import { describe, expect, it } from 'vitest';
import { fireRefusedSlot, FLASH_MS, HOTBAR_FLASH_CSS } from '../client/src/ui/hotbar-broken';
import { throwUse } from '../shared/combat/use-wear';
import { createGame } from '../shared/create-game';

const sling = (dur: number) => ({ id: 'sling', qty: 1, uid: 's1', eq: 1, dur });
const st = (over: Record<string, unknown> = {}) => ({ hotbar: ['axe', 'sling', null], hotbarIndex: 1, inventory: [sling(0)], familyMode: false, ...over });

describe('LIVEOPS S-278aeb0: Fire with a broken sling flashes its hotbar slot', () => {
  it('flashes the active slot when the throw is refused (Classic / Hardcore, crafted sling or lasso at 0)', () => {
    expect(fireRefusedSlot(st())).toBe(1);
    expect(fireRefusedSlot(st({ hotbar: ['lasso'], hotbarIndex: 0, inventory: [{ ...sling(0), id: 'lasso' }] }))).toBe(0);
  });
  it('no flash when the throw goes through', () => {
    expect(fireRefusedSlot(st({ familyMode: true }))).toBeNull(); // Family still throws
    expect(fireRefusedSlot(st({ inventory: [sling(5)] }))).toBeNull(); // not broken
    expect(fireRefusedSlot(st({ inventory: [{ ...sling(0), eq: 0 }] }))).toBeNull(); // not the equipped instance
    expect(fireRefusedSlot(st({ inventory: [] }))).toBeNull(); // starting sling never wears
    expect(fireRefusedSlot(st({ hotbarIndex: 0, inventory: [{ id: 'axe', qty: 1, uid: 'a', eq: 1, dur: 0 }] }))).toBeNull(); // not a throw
    expect(fireRefusedSlot(st({ hotbarIndex: undefined }))).toBeNull();
  });
  it('matches the shared refusal rule (throwUse) on a real game state', () => {
    for (const [family, dur] of [[false, 0], [true, 0], [false, 3]] as const) {
      const g = createGame({ seed: 7 } as never);
      const s = g.state as unknown as ReturnType<typeof st>;
      s.familyMode = family;
      s.inventory.push(sling(dur) as never);
      s.hotbar[1] = 'sling';
      s.hotbarIndex = 1;
      const refused = !throwUse(g.state, 'sling', []);
      expect(fireRefusedSlot(s) !== null).toBe(refused);
    }
  });
  it('three short red pulses, steady tint under reduced motion', () => {
    expect(HOTBAR_FLASH_CSS).toContain(`animation: tf-hb-flash ${Math.round(FLASH_MS / 3)}ms ease-in-out 3`);
    expect(HOTBAR_FLASH_CSS).toContain('outline: 3px solid #ff5544'); // not box-shadow: the broken frame holds it with !important
    expect(HOTBAR_FLASH_CSS).toMatch(/prefers-reduced-motion: reduce\) \{ \.hb\[data-flash\] \{ animation: none/);
  });
});
