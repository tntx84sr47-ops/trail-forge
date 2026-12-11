/* S-bc7fcfe — the HUD boss ring model: gentle = amber calm share, Hardcore = red health; none for a window, a calmed /
   defeated boss, no boss; the middle letter from the RU / EN name. */
import { describe, expect, it } from 'vitest';
import { CALM_COLOR, HP_COLOR, ringModel } from '../client/src/combat/boss-ring-chip.ts';

const b = (over: Partial<{ bar: number; barMax: number; mode: string; id: string }> = {}) => ({ uid: 'b1', id: 'boss_tinnik', bar: 30, barMax: 100, mode: 'idle', ...over });

describe('S-bc7fcfe boss ring', () => {
  it('gentle: amber, fills as it calms; Hardcore: red, empties with health', () => {
    expect(ringModel(b(), true, true, false)).toEqual({ f: 0.7, color: CALM_COLOR, letter: 'Т' });
    expect(ringModel(b(), false, false, false)).toEqual({ f: 0.3, color: HP_COLOR, letter: 'T' });
  });
  it('no ring: window open, calmed, defeated, no boss, no bar', () => {
    expect(ringModel(b(), true, true, true)).toBeNull();
    expect(ringModel(b({ mode: 'calmed' }), true, true, false)).toBeNull();
    expect(ringModel(b({ mode: 'defeated' }), false, true, false)).toBeNull();
    expect(ringModel(null, true, true, false)).toBeNull();
    expect(ringModel(b({ barMax: 0 }), true, true, false)).toBeNull();
  });
  it('the letter skips a title word (The / Дух / Страж / Королева)', () => {
    expect(ringModel(b({ id: 'boss_breakwood' }), true, false, false)!.letter).toBe('B');
    expect(ringModel(b({ id: 'boss_breakwood' }), true, true, false)!.letter).toBe('Б');
    expect(ringModel(b({ id: 'boss_thorn_queen' }), true, true, false)!.letter).toBe('Ш');
    expect(ringModel(b({ id: 'nope' }), true, true, false)!.letter).toBe('•');
  });
});
