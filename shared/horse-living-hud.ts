/**
 * G197: living-mount warn chrome — hunger / living-slow read for the mount bar.
 * Complements G191 Dash-stamina warn (Dash cost) with travel-fantasy vitals.
 */
import { AA_HORSE, horseLivingMul } from './horse-aa.ts';
import type { HorseState } from './types.ts';

/** Fraction of max hunger/stamina at/below which the vitals row warns. */
export const LIVING_WARN_FRAC = 0.35;

/** Living-mul below this means the horse is noticeably slowed (fill hunger/stamina). */
export const LIVING_SLOW_MUL = 0.85;

export function hungerWarn(hunger: number, maxHunger: number = AA_HORSE.maxHunger): boolean {
  return hunger / Math.max(1, maxHunger) <= LIVING_WARN_FRAC;
}

export function livingStamWarn(stamina: number, maxStamina: number = AA_HORSE.maxStamina): boolean {
  return stamina / Math.max(1, maxStamina) <= LIVING_WARN_FRAC;
}

/** True when low vitals are dragging ride speed (ArcheAge living mount). */
export function livingSlowWarn(h: HorseState): boolean {
  return horseLivingMul(h) < LIVING_SLOW_MUL;
}

/** Short chip: «Голодна» / «Медленнее» / «Hungry» / «Slowed». */
export function livingWarnChipText(
  opts: { hungerLow: boolean; slow: boolean },
  locale: 'ru' | 'en',
): string | null {
  if (!opts.hungerLow && !opts.slow) return null;
  const ru = locale === 'ru';
  if (opts.hungerLow) return ru ? 'Голодна' : 'Hungry';
  return ru ? 'Медленнее' : 'Slowed';
}

/**
 * G223: one-shot when living-mount warn first arms (hunger low or slowed).
 * Leaving warn is silent; holding warn is silent.
 */
export function livingWarnSound(
  prev: { hungerLow: boolean; slow: boolean } | null,
  next: { hungerLow: boolean; slow: boolean },
): 'horse-snort' | null {
  const was = prev ?? { hungerLow: false, slow: false };
  if ((!was.hungerLow && next.hungerLow) || (!was.slow && next.slow)) return 'horse-snort';
  return null;
}
