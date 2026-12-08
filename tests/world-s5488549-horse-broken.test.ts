import { describe, expect, it } from 'vitest';
import { brokenHorseSlots, horseBrokenCss, horseGearBroken } from '../client/src/ui/horse-broken';
import { BROKEN_VAR } from '../client/src/ui/broken-worn-css';

/** WORLD S-5488549: a broken horse-gear piece gets the same red frame + «Сломано» tag in the Stable as on the Worn tab. */
describe('WORLD S-5488549 broken horse gear in the Stable', () => {
  it('only a piece with a known condition of 0 is broken', () => {
    expect(horseGearBroken({ cond: 0, max: 160 })).toBe(true);
    expect(horseGearBroken({ cond: 1, max: 160 })).toBe(false);
    expect(horseGearBroken({ cond: undefined, max: 80 })).toBe(false); // tack with no recorded wear is whole
    expect(horseGearBroken(null)).toBe(false);
    expect(horseGearBroken(undefined)).toBe(false);
  });
  it('lists the broken slots of a worn sheet', () => {
    expect(brokenHorseSlots({ horseshoes: { cond: 0, max: 160 }, stirrups: { cond: 40, max: 80 }, blanket: { max: 60 } })).toEqual(['horseshoes']);
  });
  it('reuses the Worn-tab word variable, so the tag follows the language', () => {
    const css = horseBrokenCss();
    expect(css).toContain('#tf-horse-stable .st-slot[data-broken]::after');
    expect(css).toContain(`var(${BROKEN_VAR}`);
  });
});
