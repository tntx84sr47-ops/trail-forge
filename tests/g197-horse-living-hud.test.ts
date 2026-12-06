/**
 * G197: living-mount hunger / slow warn helpers for the mount HUD.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { AA_HORSE, ensureHorseAa } from '../shared/horse-aa.ts';
import {
  LIVING_WARN_FRAC,
  hungerWarn,
  livingSlowWarn,
  livingStamWarn,
  livingWarnChipText,
} from '../shared/horse-living-hud.ts';

describe('G197 living-mount warn HUD', () => {
  it('flags hunger and stamina at/below the warn fraction', () => {
    const max = AA_HORSE.maxHunger;
    expect(hungerWarn(max)).toBe(false);
    expect(hungerWarn(max * LIVING_WARN_FRAC)).toBe(true);
    expect(hungerWarn(max * LIVING_WARN_FRAC - 1)).toBe(true);
    expect(livingStamWarn(AA_HORSE.maxStamina)).toBe(false);
    expect(livingStamWarn(AA_HORSE.maxStamina * LIVING_WARN_FRAC)).toBe(true);
  });

  it('detects living slow when vitals are drained', () => {
    const g = createGame({ seed: 197 });
    const h = g.state.horses.find((x) => x.tamed)!;
    ensureHorseAa(h);
    h.hunger = h.maxHunger!;
    h.stamina = h.maxStamina!;
    expect(livingSlowWarn(h)).toBe(false);
    h.hunger = 5;
    h.stamina = 5;
    expect(livingSlowWarn(h)).toBe(true);
  });

  it('chip prefers Hungry over Slowed; null when fine', () => {
    expect(livingWarnChipText({ hungerLow: false, slow: false }, 'en')).toBeNull();
    expect(livingWarnChipText({ hungerLow: true, slow: true }, 'en')).toBe('Hungry');
    expect(livingWarnChipText({ hungerLow: true, slow: true }, 'ru')).toBe('Голодна');
    expect(livingWarnChipText({ hungerLow: false, slow: true }, 'en')).toBe('Slowed');
    expect(livingWarnChipText({ hungerLow: false, slow: true }, 'ru')).toBe('Медленнее');
  });
});
