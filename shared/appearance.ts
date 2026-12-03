/* S1 appearance: what a player looks like, as a handful of small integers (versioned, validated, ~16 bytes on the wire).
   The picture itself is made on each phone from these indices; no textures travel. Parts and palettes: data/appearance.json. */
import data from '../data/appearance.json';
import { HAIR_STYLES, sanitizeHeroLook, type HeroLook } from './hero-look.ts';

export const APPEARANCE_VERSION = 1;

export const BODY_KINDS = ['adult', 'child', 'toddler'] as const;
export type BodyKind = (typeof BODY_KINDS)[number];

export const APPEARANCE_KEYS = [
  'body', 'skin', 'face', 'eyes', 'hairStyle', 'hairColor', 'beard', 'freckles',
  'hat', 'top', 'pants', 'shoes', 'backpack', 'accent', 'cast',
] as const;
export type AppearanceKey = (typeof APPEARANCE_KEYS)[number];
export type Appearance = { v: typeof APPEARANCE_VERSION } & Record<AppearanceKey, number>;

export const APPEARANCE_LIMITS = data.limits as Record<AppearanceKey, number>;
export const PALETTES = data.palettes;
export const PART_NAMES = data.names;

/** Pieces that start locked and are earned in the game (cosmetic rewards: quests, trade, museum). Index 0 is always free. */
export const STARTER_HATS = 3;

export function defaultAppearance(body: BodyKind = 'adult'): Appearance {
  return {
    v: APPEARANCE_VERSION, body: BODY_KINDS.indexOf(body), skin: 1, face: 0, eyes: 0, hairStyle: 0, hairColor: 0, beard: 0,
    freckles: 0, hat: 0, top: 1, pants: 0, shoes: 1, backpack: 0, accent: 0, cast: 0,
  };
}

const clampInt = (v: unknown, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max - 1, Math.trunc(v))) : fallback;

/** Anything in, a valid appearance out: unknown / broken fields fall back to `base`. A beard only exists on an adult body. */
export function sanitizeAppearance(raw: unknown, base: Appearance = defaultAppearance()): Appearance {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = { ...base, v: APPEARANCE_VERSION } as Appearance;
  for (const k of APPEARANCE_KEYS) out[k] = clampInt(r[k], APPEARANCE_LIMITS[k], base[k]);
  if (out.body !== 0) out.beard = 0;
  return out;
}

export const bodyKind = (a: Appearance): BodyKind => BODY_KINDS[a.body] ?? 'adult';

/** Wire / save form: version digit + one hex digit per field (every limit is ≤ 16). */
export function encodeAppearance(a: Appearance): string {
  return String(APPEARANCE_VERSION) + APPEARANCE_KEYS.map((k) => a[k].toString(16)).join('');
}

export function decodeAppearance(s: unknown): Appearance | null {
  if (typeof s !== 'string' || s.length !== 1 + APPEARANCE_KEYS.length || s[0] !== String(APPEARANCE_VERSION)) return null;
  const raw: Record<string, number> = {};
  for (let i = 0; i < APPEARANCE_KEYS.length; i++) {
    const n = parseInt(s[i + 1]!, 16);
    if (Number.isNaN(n)) return null;
    raw[APPEARANCE_KEYS[i]!] = n;
  }
  return sanitizeAppearance(raw);
}

/** `rng()` in [0,1): pass a seeded generator (createRng) so the result is reproducible in tests. */
export function randomAppearance(rng: () => number, body: BodyKind = 'adult', base?: Appearance): Appearance {
  const a = { ...(base ?? defaultAppearance(body)), body: BODY_KINDS.indexOf(body) } as Appearance;
  for (const k of APPEARANCE_KEYS) {
    if (k === 'body' || k === 'cast') continue;
    a[k] = Math.floor(rng() * APPEARANCE_LIMITS[k]);
  }
  if (a.hat >= STARTER_HATS) a.hat = 0;
  return sanitizeAppearance(a, a);
}

export const FACE_FEMININE_FROM = 3;

/** What the hero rig can draw today. Face shapes 0–2 read masculine, 3–5 feminine (the rig has one body per gender);
    eyes, face, hat, backpack and cast wait for the T-13 parts. */
export function toHeroLook(a: Appearance): HeroLook {
  const female = a.face >= FACE_FEMININE_FROM;
  const style = HAIR_STYLES[a.hairStyle % HAIR_STYLES.length]!;
  const child = a.body !== 0;
  return sanitizeHeroLook({
    gender: female ? 'female' : 'male',
    height: a.body === 2 ? 0 : a.body === 1 ? 0.15 : 0.5,
    build: child ? 0.3 : 0.5,
    skin: a.skin,
    hairStyle: style,
    hairColor: PALETTES.hairColor[a.hairColor],
    beard: (PART_NAMES.beard[a.beard] ?? 'none') as HeroLook['beard'],
    top: a.top % 3 === 0 ? 'tee' : a.top % 3 === 1 ? 'long' : 'vest',
    topColor: PALETTES.top[a.top],
    bottom: a.pants % 3 === 0 ? 'jeans' : a.pants % 3 === 1 ? 'shorts' : 'cargo',
    bottomColor: PALETTES.pants[a.pants],
    shoes: a.shoes === 2 ? 'sneakers' : a.shoes === 3 ? 'sandals' : 'boots',
    shoeColor: PALETTES.shoes[a.shoes],
  });
}

/** Rig scale for the body kind (the hero rig is built at adult size). */
export const BODY_SCALE: Record<BodyKind, number> = { adult: 1, child: 0.78, toddler: 0.55 };
