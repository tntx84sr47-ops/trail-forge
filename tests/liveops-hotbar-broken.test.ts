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

import { activeToolBroken, IN_HAND_BUTTONS } from '../client/src/ui/hotbar-broken.ts';
describe('LIVEOPS S-a9b3ec7: broken tool in hand marks Aim / Fire', () => {
  const st = { hotbar: ['sling', 'bow', 'axe'], inventory: [{ id: 'sling', dur: 0 }, { id: 'bow', dur: 7 }], toolDurability: { axe: 100 } };
  it('only when the ACTIVE slot holds the broken tool', () => {
    expect(activeToolBroken({ ...st, hotbarIndex: 0 })).toBe(true);
    expect(activeToolBroken({ ...st, hotbarIndex: 1 })).toBe(false);
    expect(activeToolBroken({ ...st, hotbarIndex: 2 })).toBe(false);
    expect(activeToolBroken(st)).toBe(false);
  });
  it('the orbs get the same frame and word as the hotbar slot', () => {
    const css = hotbarBrokenCss('--tf-broken-word');
    expect(css).toContain('.orb[data-broken]::after');
    expect(css).toContain('.orb[data-broken] {');
    expect(IN_HAND_BUTTONS).toBe('[data-btn="aim"], [data-btn="fire"], [data-btn="fire2"]');
  });
});

describe('S-b6ea500: Family hotbar tag', () => {
  it('in Family the broken hotbar / in-hand tag is 🔧; other modes keep the word', async () => {
    const { hotbarBrokenCss: css0, FAMILY_HOTBAR_TAG } = await import('../client/src/ui/hotbar-broken.ts');
    const css = css0('--tf-broken-word');
    expect(FAMILY_HOTBAR_TAG).toBe('🔧');
    expect(css).toContain('#hud.family .hb[data-broken]::after, #hud.family .orb[data-broken]::after { content: "🔧"');
    expect(css).toContain('.hb[data-broken]::after, .orb[data-broken]::after { content: var(--tf-broken-word, "!")');
  });
});
