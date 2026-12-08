import { describe, it, expect } from 'vitest';
import { brokenHotbarSlots, hotbarBrokenCss } from '../client/src/ui/hotbar-broken.ts';

describe('LIVEOPS S-700cfb2: broken tool on the hotbar', () => {
  it('starting tool without a bag row: broken by toolDurability, like loadout candOf', () => {
    expect(brokenHotbarSlots({ hotbar: ['axe', 'pick', null], inventory: [], toolDurability: { axe: 0, pick: 40 } })).toEqual([0]);
    expect(brokenHotbarSlots({ hotbar: ['axe'], inventory: [] })).toEqual([]); // no record = full
  });
  it('a bag row with wear decides (the first row, as the hud shows it)', () => {
    expect(brokenHotbarSlots({ hotbar: ['pick', 'axe'], inventory: [{ id: 'pick', dur: 0 }, { id: 'axe', dur: 12 }], toolDurability: { axe: 0 } })).toEqual([0]);
  });
  it('things that do not wear are never marked', () => {
    expect(brokenHotbarSlots({ hotbar: ['wood', 'berries'], inventory: [{ id: 'wood', dur: 0 }], toolDurability: { wood: 0 } as Record<string, number> })).toEqual([]);
  });
  it('the tag is a word from the shared variable and never takes the tap', () => {
    const css = hotbarBrokenCss('--tf-broken-word');
    expect(css).toContain('content: var(--tf-broken-word');
    expect(css).toContain('pointer-events: none');
  });
});
