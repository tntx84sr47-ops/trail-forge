import { describe, expect, it } from 'vitest';
import {
  APPEARANCE_KEYS,
  APPEARANCE_LIMITS,
  STARTER_HATS,
  bodyKind,
  createRng,
  decodeAppearance,
  defaultAppearance,
  encodeAppearance,
  randomAppearance,
  sanitizeAppearance,
  toHeroLook,
} from '../shared/index.ts';
import { sanitizeHeroLook } from '../shared/hero-look.ts';
import data from '../data/appearance.json';

describe('S1 appearance', () => {
  it('limits match the palettes and the spec counts', () => {
    expect(APPEARANCE_LIMITS).toMatchObject({ skin: 8, face: 6, eyes: 6, hairStyle: 10, hairColor: 10, beard: 4, hat: 6, top: 8, pants: 6, shoes: 4, backpack: 4, accent: 10 });
    for (const k of ['skin', 'eyes', 'hairColor', 'top', 'pants', 'shoes', 'accent'] as const) expect(data.palettes[k]).toHaveLength(APPEARANCE_LIMITS[k]);
    for (const k of ['hairStyle', 'beard', 'hat', 'backpack'] as const) expect(data.names[k]).toHaveLength(APPEARANCE_LIMITS[k]);
    expect(Object.keys(APPEARANCE_LIMITS).sort()).toEqual([...APPEARANCE_KEYS].sort());
    for (const k of APPEARANCE_KEYS) expect(APPEARANCE_LIMITS[k]).toBeLessThanOrEqual(16);
  });

  it('sanitize clamps, ignores junk and keeps a beard for adults only', () => {
    const a = sanitizeAppearance({ skin: 99, face: -4, hairStyle: 'x', eyes: 2.9, beard: 3, body: 1, hat: NaN, __proto__: { top: 5 } });
    expect(a.skin).toBe(APPEARANCE_LIMITS.skin - 1);
    expect(a.face).toBe(0);
    expect(a.hairStyle).toBe(0);
    expect(a.eyes).toBe(2);
    expect(a.beard).toBe(0);
    expect(bodyKind(a)).toBe('child');
    expect(sanitizeAppearance(null)).toEqual(defaultAppearance());
    expect(sanitizeAppearance({ body: 0, beard: 3 }).beard).toBe(3);
  });

  it('wire code round trips and rejects broken codes', () => {
    const rng = createRng(7);
    for (let i = 0; i < 50; i++) {
      const a = randomAppearance(() => rng.next(), (['adult', 'child', 'toddler'] as const)[i % 3]);
      const s = encodeAppearance(a);
      expect(s).toHaveLength(16);
      expect(decodeAppearance(s)).toEqual(a);
    }
    for (const bad of ['', '1abc', '2' + '0'.repeat(15), '1' + 'z'.repeat(15), 5, null]) expect(decodeAppearance(bad)).toBeNull();
  });

  it('random is reproducible with a seeded rng and starts with free pieces only', () => {
    const run = (seed: number) => {
      const r = createRng(seed);
      return randomAppearance(() => r.next());
    };
    expect(run(3)).toEqual(run(3));
    expect(run(3)).not.toEqual(run(4));
    for (let s = 0; s < 40; s++) expect(run(s).hat).toBeLessThan(STARTER_HATS);
  });

  it('maps onto a valid hero look; children and toddlers are smaller', () => {
    const rng = createRng(11);
    for (let i = 0; i < 60; i++) {
      const look = toHeroLook(randomAppearance(() => rng.next(), (['adult', 'child', 'toddler'] as const)[i % 3]));
      expect(sanitizeHeroLook(look)).toEqual(look);
    }
    expect(toHeroLook(defaultAppearance('toddler')).height).toBeLessThan(toHeroLook(defaultAppearance('adult')).height);
    expect(toHeroLook({ ...defaultAppearance(), face: 4 }).gender).toBe('female');
  });
});
