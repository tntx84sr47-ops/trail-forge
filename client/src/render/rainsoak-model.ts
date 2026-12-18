/**
 * GFX-RAINSOAK (LIVEOPS) — «the world soaks in rain»: the rules, pure (no three.js; rainsoak.ts and the tests use them).
 * Wet wood, stone, thatch and bark go darker (water fills the pores, so less light scatters back out of the surface)
 * and glossier (a film of water on top): measured soaked albedo is ~0.55–0.7 of dry for porous stuff, roughness falls by
 * half or more. Metal barely darkens. The amount follows fx.wet, the ground's own soak / dry curve (render/
 * wetness-model.ts), so walls, roofs and the road dry together after the rain.
 */

export const RS = {
  /** the darkest a fully porous surface gets when soaked (albedo ×) */
  darken: 0.4,
  /** roughness × at full soak, and its floor */
  roughK: 0.45,
  roughMin: 0.14,
  /** Phong shininess × at full soak */
  shineK: 4,
  /** re-apply when fx.wet moved this much; rescan the scene for new things this often (s) */
  step: 0.01,
  scanS: 3,
} as const;

export function rainsoakOff(search: string): boolean {
  return /[?&]rainsoak=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 0..1 how much a surface soaks: metal sheds water, everything else drinks it. */
export function porosity(metalness: number): number {
  return 1 - 0.85 * clamp01(metalness);
}

/** Albedo multiplier at wetness `w` (0..1) and porosity `p`. */
export function darkK(w: number, p: number): number {
  return 1 - RS.darken * clamp01(w) * clamp01(p);
}

/** Wet roughness from the dry one. */
export function wetRough(r: number, w: number, p: number): number {
  const k = clamp01(w) * clamp01(p);
  return Math.min(r, Math.max(RS.roughMin, r * (1 - (1 - RS.roughK) * k)));
}

/** Objects that keep their own wet look, or are not things in the rain. */
const SKIP_NAMES = ['terrain', 'lake', 'world2-water', 'sky', 'water-surface', 'grass'];

export type SoakCandidate = {
  /** the object's own name and its ancestors' names, nearest first */
  names: readonly string[];
  /** a figure / animal (GFX-48 and the horse coat own their wetness) */
  figure: boolean;
  type: string;
  transparent: boolean;
  emissive: number;
};

/** Should this material on this object soak? */
export function soaks(c: SoakCandidate): boolean {
  if (c.figure || c.transparent || c.emissive > 0.02) return false;
  if (!['MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshLambertMaterial', 'MeshPhongMaterial'].includes(c.type)) return false;
  for (const n of c.names) {
    if (n.startsWith('char-') || n.startsWith('terrain')) return false;
    if (SKIP_NAMES.includes(n)) return false;
  }
  return true;
}
