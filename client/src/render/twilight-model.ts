/**
 * GFX-TWILIGHT (LIVEOPS) — «the blue hour», pure rules (no `three`; root tests import this).
 *
 * Real twilight: after sunset the sky does not go dark at once. While the sun is 0–6° below the horizon (civil twilight)
 * the west keeps a warm afterglow and the rest of the sky turns blue; by 12° (nautical) it is night. Opposite the sun the
 * Earth's own shadow rises from the horizon as a blue-grey band with the pink «Belt of Venus» above it.
 *
 * The game clock (sky.ts): sunrise 0.25, sunset 0.75; sun height = sin((tod − 0.25)·2π). Before this layer, sky.ts read the
 * sun height clamped at 0, so its golden «dusk» weight fell to 0 the moment the sun touched the horizon.
 */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const TWI = {
  /** sin of the sun depth where the palette reaches night (game sun moves fast: a bit past nautical, ~17°). */
  endSin: 0.3,
  /** The golden weight that the sky keeps at the instant of sunset (sky.ts own dusk weight is 0 there). */
  duskAtSet: 0.55,
} as const;

/** Signed sun height (sin of elevation) for the game clock. */
export function sunSin(tod: number): number {
  return Math.sin((tod - 0.25) * Math.PI * 2);
}

/**
 * T1: the golden («dusk») palette weight carried below the horizon: TWI.duskAtSet at sunset, easing to 0 at TWI.endSin depth.
 * Never lowers sky.ts own weight (`dusk`) and changes nothing once the sun is above sin 0.08 (~5°).
 */
export function twilightDusk(dusk: number, tod: number): number {
  const s = sunSin(tod);
  // just above the horizon sky.ts own weight is 0 (its curve starts at sin 0.03): hold the carried weight there and hand
  // over to sky.ts curve by sin 0.08, so there is no step anywhere
  if (s >= 0) return Math.max(dusk, TWI.duskAtSet * (1 - smooth(0.03, 0.08, s)));
  const k = 1 - smooth(0, TWI.endSin, -s);
  return Math.max(dusk, TWI.duskAtSet * Math.pow(k, 1.5));
}

/**
 * T1 (sky): strength of the twilight wash — the blue sky with a lighter, warmer horizon drawn over the night panorama
 * (the panoramas themselves keep their weights: the sunset one has a painted sun). Eases in from the moment of sunset
 * and follows the palette curve down to night.
 */
export function washK(tod: number): number {
  const s = sunSin(tod);
  if (s >= 0.02) return 0;
  const k = 1 - smooth(0, TWI.endSin, Math.max(0, -s));
  return smooth(-0.02, 0.04, -s) * Math.pow(k, 1.5);
}

/** T2: strength of the Earth's shadow / Belt of Venus: from just before sunset (sun 3° up) to ~10° below. */
export function beltK(tod: number): number {
  const d = -sunSin(tod); // sun depth (sin)
  return smooth(-0.05, 0.01, d) * (1 - smooth(0.12, 0.19, d));
}

/** T2: height (sin of elevation) of the top of the Earth's shadow: it rises as the sun sinks. */
export function shadowTop(tod: number): number {
  const d = -sunSin(tod);
  return clamp(0.015 + 1.4 * Math.max(0, d), 0.015, 0.3);
}

/** T3: strength of the afterglow arch over the sunset point: strongest just after sunset, gone at ~11° depth. */
export function glowK(tod: number): number {
  const d = -sunSin(tod);
  return smooth(-0.02, 0.015, d) * (1 - smooth(0.1, 0.2, d));
}

/** Sun azimuth (x = cos, z = sin) for the game clock, as sky.ts places the sun. */
export function sunAz(tod: number): number {
  const a = (tod - 0.25) * Math.PI * 2;
  return Math.atan2(Math.sin(a * 0.35) * 40, Math.cos(a) * 180);
}

/** `?twilight=0` keeps the old sky (T1 hook returns sky.ts own weight; no bands). */
export function twilightOff(search: string): boolean {
  return /[?&]twilight=0(&|$)/.test(search);
}
