export type HeroGender = 'male' | 'female';
export type HairStyle = 'short' | 'buzz' | 'long' | 'bun' | 'bald';
export type BeardStyle = 'none' | 'stubble' | 'short' | 'full';
export type TopStyle = 'tee' | 'long' | 'vest';
export type BottomStyle = 'jeans' | 'shorts' | 'cargo';
export type ShoeStyle = 'boots' | 'sneakers' | 'sandals';

export interface HeroLook {
  gender: HeroGender;
  /** 0..1 — 0.5 is average (≈1.78 m male / 1.68 m female). */
  height: number;
  /** 0..1 — slim → broad. */
  build: number;
  /** Index into SKIN_TONES. */
  skin: number;
  hairStyle: HairStyle;
  hairColor: string;
  beard: BeardStyle;
  top: TopStyle;
  topColor: string;
  bottom: BottomStyle;
  bottomColor: string;
  shoes: ShoeStyle;
  shoeColor: string;
}

export const SKIN_TONES = ['#f3d2b8', '#e8c4a8', '#d3a37c', '#b57f56', '#8a5a3b', '#5e3b26', '#fbe3d0', '#3f2718'] as const;
export const HAIR_COLORS = ['#15100c', '#3a2616', '#6b4423', '#a8742f', '#d8c48a', '#8c8c8c', '#a8321c', '#2a4a8c'] as const;
export const CLOTH_COLORS = ['#3a3f45', '#9eb6d4', '#c4553a', '#5a8a4a', '#d8b84a', '#e8e4d8', '#6a4a8c', '#2c3340'] as const;
export const SHOE_COLORS = ['#141414', '#4a3020', '#e8e4d8', '#7a2a1c', '#2c4a7a'] as const;

export const HAIR_STYLES: HairStyle[] = ['short', 'buzz', 'long', 'bun', 'bald'];
export const BEARD_STYLES: BeardStyle[] = ['none', 'stubble', 'short', 'full'];
export const TOP_STYLES: TopStyle[] = ['tee', 'long', 'vest'];
export const BOTTOM_STYLES: BottomStyle[] = ['jeans', 'shorts', 'cargo'];
export const SHOE_STYLES: ShoeStyle[] = ['boots', 'sneakers', 'sandals'];

/** Default: adult man, short dark hair, no cast, no ponytail. */
export function defaultHeroLook(): HeroLook {
  return {
    gender: 'male',
    height: 0.5,
    build: 0.5,
    skin: 1,
    hairStyle: 'short',
    hairColor: HAIR_COLORS[0],
    beard: 'none',
    top: 'tee',
    topColor: CLOTH_COLORS[1],
    bottom: 'jeans',
    bottomColor: CLOTH_COLORS[7],
    shoes: 'boots',
    shoeColor: SHOE_COLORS[1],
  };
}

const hex = (v: unknown, fallback: string) =>
  typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : fallback;
const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback;
const unit = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;

export function sanitizeHeroLook(raw: Partial<HeroLook> | null | undefined, base: HeroLook = defaultHeroLook()): HeroLook {
  const r = raw ?? {};
  const gender = pick(r.gender, ['male', 'female'] as const, base.gender);
  const skinIdx = typeof r.skin === 'number' && Number.isInteger(r.skin) ? r.skin : base.skin;
  return {
    gender,
    height: unit(r.height, base.height),
    build: unit(r.build, base.build),
    skin: Math.max(0, Math.min(SKIN_TONES.length - 1, skinIdx)),
    hairStyle: pick(r.hairStyle, HAIR_STYLES, base.hairStyle),
    hairColor: hex(r.hairColor, base.hairColor),
    beard: gender === 'female' ? 'none' : pick(r.beard, BEARD_STYLES, base.beard),
    top: pick(r.top, TOP_STYLES, base.top),
    topColor: hex(r.topColor, base.topColor),
    bottom: pick(r.bottom, BOTTOM_STYLES, base.bottom),
    bottomColor: hex(r.bottomColor, base.bottomColor),
    shoes: pick(r.shoes, SHOE_STYLES, base.shoes),
    shoeColor: hex(r.shoeColor, base.shoeColor),
  };
}
