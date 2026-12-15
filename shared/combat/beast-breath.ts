/**
 * BEAST-BREATH — two small signs that a creature is a living body in real weather:
 *  - in the cold (high near the snowline, frosty nights and dawns, damp fog and rain make it worse) bosses and beasts
 *    breathe out a soft white puff from the muzzle every few seconds; running or just after a blow they pant faster;
 *    in a warm day there is nothing;
 *  - a beast that waded through water shakes itself off once on the bank (a spray at body height) and then drips for
 *    a while.
 * Pure (no three.js). Every mode: breath and water are not violence.
 */

/** Coldness 0..1 from the height under the snowline (m, negative = above it), the frost (0..1) and the weather. */
export function coldness(belowLine: number, frost: number, weather: string | undefined): number {
  const alt = Math.max(0, Math.min(1, (BREATH.altM - belowLine) / BREATH.altM)); // 0 at altM below the line, 1 at it
  const night = 0.6 * Math.max(0, Math.min(1, frost));
  const damp = weather === 'fog' || weather === 'rain' ? 0.15 : weather === 'storm' ? 0.25 : 0;
  return Math.max(0, Math.min(1, Math.max(alt, night) + (alt > 0 || night > 0 ? damp : 0)));
}

export const BREATH = {
  /** from this many metres under the snowline the air starts to be cold */
  altM: 70,
  /** breath shows from this coldness up */
  showFrom: 0.45,
  /** seconds between breaths at rest and at full effort */
  restS: 3.4,
  pantS: 1.1,
  /** effort stays up this long after a blow */
  afterBlowS: 4,
  /** only near the camera, and at most this many puffs a second over all creatures */
  range: 35,
  perS: 10,
} as const;

export const breathes = (cold: number): boolean => cold >= BREATH.showFrom;

/** Seconds to the next breath for an effort 0..1 (running speed, a recent blow). */
export const breathEvery = (effort: number): number => BREATH.restS + (BREATH.pantS - BREATH.restS) * Math.max(0, Math.min(1, effort));

/** Puff count and size: a colder air and a bigger body make a bigger cloud. */
export function breathPuff(cold: number, size: number): { n: number; scale: number } {
  const k = Math.max(0, Math.min(1, (cold - BREATH.showFrom) / (1 - BREATH.showFrom)));
  return { n: Math.max(1, Math.round((1 + 2 * k) * Math.min(2.2, Math.max(0.6, size)))), scale: (0.5 + 0.5 * k) * Math.min(2.5, Math.max(0.5, size)) };
}

/** Muzzle of a 1-size body, in metres: height above the ground and forward of the body centre. Fliers / wisps: none. */
export const MUZZLE: Record<string, { up: number; fwd: number } | null> = {
  touched_wolf: { up: 0.62, fwd: 0.62 },
  touched_boar: { up: 0.5, fwd: 0.7 },
  touched_gator: { up: 0.28, fwd: 1.1 },
  touched_raccoon: { up: 0.3, fwd: 0.32 },
  shadow_leaper: { up: 0.65, fwd: 0.5 },
  murk_mole: { up: 0.3, fwd: 0.35 },
  murk_guardian: { up: 1.5, fwd: 0.55 },
  artel_scout: { up: 1.6, fwd: 0.15 },
  artel_thug: { up: 1.65, fwd: 0.15 },
  artel_archer: { up: 1.6, fwd: 0.15 },
  artel_arsonist: { up: 1.6, fwd: 0.15 },
  artel_drover: { up: 1.6, fwd: 0.15 },
};
export const muzzleOf = (id: string): { up: number; fwd: number } | null => MUZZLE[id] ?? null;
/** A boss of height h (m): its muzzle sits high and forward. */
export const bossMuzzle = (h: number): { up: number; fwd: number } => ({ up: h * 0.78, fwd: h * 0.32 });

export const WET = {
  /** body deeper than this under the water line counts as wading */
  wadeM: 0.15,
  /** seconds a coat drips after leaving water */
  dripS: 15,
  /** seconds between drips (a few drops each) */
  dripEveryS: 0.45,
} as const;

/** One creature's wet coat: `step` says when to shake (once, on the bank) and when to drip. */
export class WetCoat {
  private wading = false;
  private left = 0;
  private tick = 0;
  step(inWater: boolean, dt: number): { shake: boolean; drip: boolean; wet: number } {
    let shake = false;
    if (inWater) {
      this.wading = true;
      this.left = WET.dripS;
      this.tick = 0;
      return { shake, drip: false, wet: 1 };
    }
    if (this.wading) {
      this.wading = false;
      shake = true; // out on the bank: one good shake
    }
    if (this.left <= 0) return { shake, drip: false, wet: 0 };
    this.left = Math.max(0, this.left - dt);
    this.tick += dt;
    let drip = false;
    // drips thin out as the coat dries
    const every = WET.dripEveryS * (1 + 2 * (1 - this.left / WET.dripS));
    if (this.tick >= every) {
      this.tick = 0;
      drip = this.left > 0;
    }
    return { shake, drip, wet: this.left / WET.dripS };
  }
}
