import { describe, expect, it } from 'vitest';
import { STOW_PLACE, stowedKit, stowKey } from '../client/src/actors/stowed-kit-model.ts';

const m = (hotbar: (string | null)[], i = 0, mounted = false) => ({ hotbar, hotbarIndex: i, inventory: [], toolDurability: {}, equipment: {}, equipQ: {}, player: { mounted } }) as never;

describe('GFX-23 the kit on the body (model)', () => {
  it('hotbar tools not in the hand go to their place, one per place, in hotbar order', () => {
    expect(stowedKit(m(['axe', 'pick', 'sickle', 'lasso', 'bow', null]))).toEqual([
      { place: 'back', tool: 'pick' },
      { place: 'hip', tool: 'sickle' },
      { place: 'coil', tool: 'lasso' },
    ]);
    // the held tool is never duplicated on the body; switching frees its place
    expect(stowedKit(m(['axe', 'pick', 'sickle', 'lasso', 'bow'], 1))).toEqual([
      { place: 'hip', tool: 'axe' },
      { place: 'coil', tool: 'lasso' },
      { place: 'back', tool: 'bow' },
    ]);
  });

  it('only the hotbar, never the bag alone; unlisted tools (rifles, net guns) are not drawn; duplicates once', () => {
    expect(stowedKit(m([null, null, null]))).toEqual([]);
    expect(stowedKit(m(['axe', 'dart_rifle', 'net_gun']))).toEqual([]);
    expect(stowedKit(m(['sickle', 'axe', 'axe']))).toEqual([{ place: 'hip', tool: 'axe' }]);
    expect(stowedKit(null)).toEqual([]);
    expect(STOW_PLACE.dart_rifle).toBeUndefined();
  });

  it('asleep: nothing in the hand, so the selected tool is carried too; a rider holds only riding weapons', () => {
    expect(stowedKit(m(['axe', 'pick']), true)).toEqual([{ place: 'hip', tool: 'axe' }, { place: 'back', tool: 'pick' }]);
    // mounted with an axe selected: the axe is not in the hand (not a riding weapon), so it rides at the hip
    expect(stowedKit(m(['axe', 'bow'], 0, true))).toEqual([{ place: 'hip', tool: 'axe' }, { place: 'back', tool: 'bow' }]);
  });

  it('the key changes with the kit and with its look', () => {
    const k = stowedKit(m(['axe', 'pick']));
    expect(stowKey(k, ['a'])).not.toBe(stowKey(k, ['b']));
    expect(stowKey(k)).not.toBe(stowKey(stowedKit(m(['axe', 'bow']))));
  });
});
