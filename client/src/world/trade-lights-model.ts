/**
 * GFX-35 (ITEMS/GFX): trade lights at night. The trade places of the GFX-2x/3x series (GFX-26 hub tables, GFX-31 open
 * stalls, GFX-33 notice boards, GFX-34 price slates) went dark at night like the empty ground around them. Now each has a
 * small iron lantern — hung under the stall's awning, on a pole behind the hub table, under the notice board's roof,
 * standing beside the slate — that is lit from dusk to dawn (the lamp posts' night window), fading in and out over the
 * twilight. No real lights (phone FPS): a glowing core and an additive halo.
 * Pure model, without three: how lit the lanterns are at a time of day, and where each kind of place hangs its lantern.
 */
/** The night window of the lamp posts (render/lantern-lights-pure.ts isNight: < 0.23 or > 0.77), with a twilight fade. */
export const DUSK = 0.77;
export const DAWN = 0.23;
export const FADE = 0.03;

/** 0 by day … 1 at night; linear over FADE on each side of dusk and dawn. */
export function glowAt(tod: number): number {
  const t = ((tod % 1) + 1) % 1;
  const up = (t - (DUSK - FADE)) / (2 * FADE); // dusk: 0 → 1
  const down = ((DAWN + FADE) - t) / (2 * FADE); // dawn: 1 → 0
  return Math.max(0, Math.min(1, Math.max(up, down)));
}

export type LampKind = 'hang' | 'pole' | 'stand';
/** A lantern place in a layer's local frame (origin on the ground under the place, +z its front). */
export type LampAt = { x: number; y: number; z: number; kind: LampKind };

/** Under a stall's awning: the middle of the front edge, a hand's width below the canvas (front height h, depth d). */
export const stallLamp = (front: number, depth: number): LampAt => ({ x: 0, y: front - 0.22, z: depth / 2 - 0.08, kind: 'hang' });
/** Behind a hub table: on its own pole at the back middle. */
export const tableLamp = (tableD: number): LampAt => ({ x: 0, y: 1.85, z: -tableD / 2 - 0.12, kind: 'pole' });
/** Under the notice board's roof, in front of the board. */
export const boardLamp = (low: number, h: number): LampAt => ({ x: 0, y: low + h + 0.12, z: 0.22, kind: 'hang' });
/** On the ground beside the slate's foot. */
export const slateLamp = (w: number, foot: number): LampAt => ({ x: w / 2 + 0.28, y: 0, z: foot, kind: 'stand' });

/** Change key for the lantern set (places only; the glow is a uniform-like per-frame value). */
export function lampsKey(ps: ReadonlyArray<{ x: number; y: number; z: number }>): string {
  return ps.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`).join('|');
}
