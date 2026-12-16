/**
 * EYESHINE (COMBAT, claude5) — at night many animals' eyes shine back in a lantern's light: the tapetum lucidum behind
 * the retina returns the light toward its source, so the glow is seen only near the light's line (the family carries
 * the lanterns; the camera stands just behind them) and only when the animal looks your way. Pure; no three.js.
 *
 * Real colours (field guides, «eyeshine» charts): canids yellow-green to green, deer green to blue-green, raccoon
 * yellow-amber, wild boar a faint amber-orange, crocodilians red-orange, wolf spiders / harvestmen tiny blue-green,
 * owls / bats faint red, fish (pike) faint silver-green. People, birds (ravens: no tapetum) and spirits: none.
 */

/** Creature id → eyeshine colour (hex) and strength 0..1; absent = no eyeshine. */
export const EYESHINE: Readonly<Record<string, { c: number; k: number }>> = {
  touched_wolf: { c: 0xc8e85a, k: 1 },
  shadow_leaper: { c: 0xa8f070, k: 0.9 },
  touched_raccoon: { c: 0xffd35a, k: 0.95 },
  touched_boar: { c: 0xffa24a, k: 0.45 },
  touched_gator: { c: 0xff6a2a, k: 0.9 },
  touched_pike: { c: 0xcfe8c0, k: 0.35 },
  touched_eel: { c: 0xcfe8c0, k: 0.3 },
  cave_bat: { c: 0xff7a5a, k: 0.35 },
  harvestman_spider: { c: 0x8ff0dc, k: 0.6 },
  murk_mole: { c: 0xffc878, k: 0.3 },
  boss_white_elk: { c: 0x9cf0a8, k: 1 },
  boss_dark_deer: { c: 0x7ce0b8, k: 0.95 },
  boss_tinnik: { c: 0xff7a3a, k: 0.7 },
  boss_python_king: { c: 0xffd070, k: 0.5 },
};

export const EYE = {
  /** A lantern's useful reach for eyeshine (m). */
  reach: 26,
  /** cos of the head-to-camera angle where the shine starts / is full (it looks at you). */
  faceFrom: 0.45,
  faceFull: 0.92,
  /** Glint size (m) at k = 1. */
  size: 0.4, // the glint with its soft halo (the bright core is ~ a third of it)
  max: 48,
} as const;

/** 0..1 darkness from the time of day (0..1, 0.5 = noon): full at night, ramps through dusk and dawn. */
export function darkness(tod: number): number {
  const t = ((tod % 1) + 1) % 1;
  const ramp = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  if (t < 0.5) return 1 - ramp(0.2, 0.26, t); // dawn: dark until 0.20, gone by 0.26
  return ramp(0.74, 0.8, t); // dusk
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Shine 0..1 for one creature: `id`, distance to the camera (m), `facing` = cos of the angle between where its head
 * points and the way to the camera, `dark` 0..1, `storm`: rain / storm halves the reach (the light is swallowed).
 */
export function eyeshine(id: string, dist: number, facing: number, dark: number, storm = false): number {
  const e = EYESHINE[id];
  if (!e || dark <= 0) return 0;
  const reach = EYE.reach * (storm ? 0.6 : 1);
  if (dist > reach || dist < 1.2) return 0;
  const near = 1 - smooth(reach * 0.55, reach, dist);
  return e.k * dark * near * smooth(EYE.faceFrom, EYE.faceFull, facing);
}

/** Half the distance between the eyes (m) from the eye socket's height above the feet (bigger head, wider eyes). */
export const eyeHalfGap = (eyeH: number): number => Math.max(0.025, Math.min(0.16, eyeH * 0.075));
