/**
 * GFX-52 (ITEMS/GFX) «footprints in snow and mud». Pure part (no three): when a walker leaves a print, which kind, on
 * which side, how long it lasts and how strong it shows. footprints.ts draws them all as one instanced draw.
 *  - surface: snow cover (coverAt ≥ SNOW_MIN, the terrain's own rule) → 'snow'; else soaked ground (rain wetness
 *    ≥ MUD_MIN) → 'mud'; else nothing (dry meadow and road keep no prints).
 *  - stride: a print every STRIDE[kind] metres, alternating left / right of the walking line; horses drop a pair of
 *    hoof prints per stride.
 *  - life: snow prints last SNOW_LIFE s but fill in under falling snow (FILL_LIFE); mud prints last MUD_LIFE s and fade
 *    faster as the ground dries.
 */
export type Walker = 'adult' | 'child' | 'toddler' | 'horse';
export type Surface = 'snow' | 'mud';

export const SNOW_MIN = 0.35;
export const MUD_MIN = 0.45;
export const SNOW_LIFE = 240;
export const FILL_LIFE = 60;
export const MUD_LIFE = 180;

export const STRIDE: Record<Walker, number> = { adult: 0.72, child: 0.55, toddler: 0.4, horse: 1.15 };
/** Print size (width, length) in metres and the side offset from the walking line. */
export const SIZE: Record<Walker, { w: number; l: number; side: number }> = {
  adult: { w: 0.12, l: 0.29, side: 0.11 },
  child: { w: 0.09, l: 0.21, side: 0.08 },
  toddler: { w: 0.07, l: 0.15, side: 0.06 },
  horse: { w: 0.14, l: 0.15, side: 0.2 },
};

export function surfaceAt(snowCover: number, wetGround: number): Surface | null {
  if (snowCover >= SNOW_MIN) return 'snow';
  if (wetGround >= MUD_MIN) return 'mud';
  return null;
}

/** Multiply tint of a print (1 = no change): snow = a cool blue-grey dent, mud = dark wet earth. */
export const TINT: Record<Surface, [number, number, number]> = { snow: [0.66, 0.74, 0.86], mud: [0.26, 0.22, 0.19] };

export type Print = { x: number; z: number; yaw: number; walker: Walker; surface: Surface; side: -1 | 1; hoof: boolean };

/** One walker's trail: feed its position each frame, get the prints it leaves. */
export class Trail {
  private x = NaN;
  private z = NaN;
  private acc = 0;
  private side: -1 | 1 = 1;
  readonly walker: Walker;
  constructor(walker: Walker) {
    this.walker = walker;
  }

  /** `surface` at the walker's feet now (null = leaves nothing). A jump of more than 4 m (teleport, respawn) resets. */
  step(x: number, z: number, surface: Surface | null): Print[] {
    if (!Number.isFinite(this.x)) {
      this.x = x;
      this.z = z;
      return [];
    }
    const dx = x - this.x, dz = z - this.z;
    const d = Math.hypot(dx, dz);
    if (d > 4) {
      this.x = x;
      this.z = z;
      this.acc = 0;
      return [];
    }
    if (d < 0.02) return [];
    this.acc += d;
    const yaw = Math.atan2(dx, dz);
    const out: Print[] = [];
    const stride = STRIDE[this.walker];
    // prints fall along the segment just walked (several at a low frame rate)
    while (this.acc >= stride) {
      this.acc -= stride;
      const back = this.acc / d; // how far back along the segment this print lies
      const px = x - dx * Math.min(1, back), pz = z - dz * Math.min(1, back);
      if (surface) {
        const horse = this.walker === 'horse';
        this.side = this.side === 1 ? -1 : 1;
        out.push({ x: px, z: pz, yaw, walker: this.walker, surface, side: this.side, hoof: horse });
        if (horse) out.push({ x: px + Math.sin(yaw) * 0.45, z: pz + Math.cos(yaw) * 0.45, yaw, walker: 'horse', surface, side: (this.side * -1) as -1 | 1, hoof: true });
      }
    }
    this.x = x;
    this.z = z;
    return out;
  }
}

/** World position of a print's centre (offset to its side of the walking line). */
export function printPos(p: Print): { x: number; z: number } {
  const s = SIZE[p.walker].side * p.side;
  return { x: p.x + Math.cos(p.yaw) * s, z: p.z - Math.sin(p.yaw) * s };
}

/**
 * Strength 0..1 of a print `age` s old: full at first, then fading over its life. Snow prints fill in faster while it
 * snows; mud prints fade faster as the ground dries (wetGround under MUD_MIN).
 */
export function printStrength(surface: Surface, age: number, snowing: boolean, wetGround: number): number {
  if (!(age >= 0)) return 0;
  let life = surface === 'snow' ? (snowing ? FILL_LIFE : SNOW_LIFE) : MUD_LIFE * (wetGround >= MUD_MIN ? 1 : 0.35);
  life = Math.max(1, life);
  const t = age / life;
  return t >= 1 ? 0 : 1 - t * t;
}
