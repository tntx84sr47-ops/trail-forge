/**
 * COMBAT C-A2 — this device's tier for the room hello (shared/combat/tiers.ts has the rules).
 * FULL: a fine pointer (mouse / trackpad), or a connected gamepad. Otherwise (touch-only phone) LITE.
 * No DOM (node tests, workers): LITE — the safe side (never PvP).
 */
import type { DeviceTier } from '../../../shared/combat/tiers.ts';

export function deviceTier(): DeviceTier {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'lite';
    if (window.matchMedia('(any-pointer: fine)').matches) return 'full';
    const pads = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    if (Array.from(pads ?? []).some((p) => !!p)) return 'full';
  } catch {
    /* unknown: lite */
  }
  return 'lite';
}
