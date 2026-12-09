/**
 * WORLD W73 (S-78e6a68): splash drops when the kid RUNS through shallow water — ankle- to knee-deep (the lake rim, a
 * river edge, a ford), not when standing, swimming or riding. Pure: the client throws the drops
 * (client/src/render/world2/splash-drops.ts). No sound (the existing water sounds stay).
 */
export const SPLASH = {
  /** A crouched creep (1.6 m/s, 1 m/s in a ford) does not splash; normal moving (3.8, a kid 5.2; ×0.6 in a ford) does. */
  minSpeed: 2,
  /** Drops per metre run (at minSpeed and up). */
  perMetre: 7,
  /** At most this many drops a second. */
  maxRate: 40,
  /** Faster than this is a teleport / respawn, not a run (m/s). */
  maxSpeed: 15,
  /** Deeper than this (thigh-deep and up) the legs push water — the W71 wake — they do not kick drops. */
  maxDepth: 0.6,
} as const;

export interface SplashHero {
  swimming?: boolean;
  mounted?: boolean;
}

/** Drops a second for a hero moving at `speed` (m/s) in water `depth` deep (0 = dry). */
export function splashRate(p: SplashHero, depth: number, speed: number): number {
  if (p.swimming || p.mounted) return 0;
  if (!(depth > 0.05) || depth > SPLASH.maxDepth) return 0;
  if (!(speed >= SPLASH.minSpeed) || speed > SPLASH.maxSpeed) return 0;
  return Math.min(SPLASH.maxRate, SPLASH.perMetre * speed);
}
