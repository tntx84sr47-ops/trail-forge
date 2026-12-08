/* S1 device profiles: who plays on this phone. No DOM, no THREE: unit-tested with a fake storage.
   A profile = name + look + control profile + language (+ its own login to the server and its last world). */
import {
  BODY_KINDS,
  decodeAppearance,
  defaultAppearance,
  encodeAppearance,
  sanitizeAppearance,
  toHeroLook,
  type Appearance,
  type BodyKind,
} from '../../../shared/appearance.ts';
import { isProfileId, type ProfileId } from '../../../shared/profiles.ts';
import { adoptHints, hintsOf } from './hint-scope.ts'; // ==== LEAD ==== S-052cb51 seen hints travel with the profile code
const hintStore = (): StorageLike | null => (typeof localStorage !== 'undefined' ? localStorage : null); // ==== LEAD ====

export type ProfileKind = BodyKind | 'guest';
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface DeviceProfile {
  id: string;
  name: string;
  kind: ProfileKind;
  /** Appearance wire code. */
  app: string;
  controls: ProfileId;
  lang: 'ru' | 'en';
  /** Age said at character creation (J1 #10). The profile kind (adult / child / toddler) follows it, never the body shape. */
  age?: number;
}

export interface ProfileBook {
  v: 1;
  list: DeviceProfile[];
  /** The profile that played last (Continue opens its last world). */
  active: string | null;
}

export const BOOK_KEY = 'tf.profiles.v1';
export const NAME_MAX = 16;

const KIND_CONTROLS: Record<ProfileKind, ProfileId> = { adult: 'adventurer', child: 'explorer', toddler: 'little', guest: 'adventurer' };
export const defaultControls = (k: ProfileKind): ProfileId => KIND_CONTROLS[k];

/** Age limits: up to 4 toddler, up to 15 child (never Hardcore), 16 and over adult. */
export const AGE_MIN = 1;
export const AGE_MAX = 99;
export const ADULT_AGE = 16;
export const TODDLER_MAX_AGE = 4;
export const cleanAge = (raw: unknown): number | undefined => {
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n >= AGE_MIN && n <= AGE_MAX ? n : undefined;
};
export const kindForAge = (age: number): Exclude<ProfileKind, 'guest'> => (age <= TODDLER_MAX_AGE ? 'toddler' : age < ADULT_AGE ? 'child' : 'adult');

export const bodyOfKind = (k: ProfileKind): BodyKind => (k === 'guest' ? 'adult' : k);

export function cleanName(raw: unknown, fallback = 'Player'): string {
  // eslint-disable-next-line no-control-regex
  const s = String(raw ?? '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  return s || fallback;
}

export function emptyBook(): ProfileBook {
  return { v: 1, list: [], active: null };
}

function sanitizeProfile(raw: unknown): DeviceProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !/^[a-z0-9-]{3,24}$/.test(r.id)) return null;
  const kind: ProfileKind = r.kind === 'child' || r.kind === 'toddler' || r.kind === 'guest' ? r.kind : 'adult';
  const app = decodeAppearance(r.app) ?? defaultAppearance(bodyOfKind(kind));
  return {
    id: r.id,
    name: cleanName(r.name),
    kind,
    app: encodeAppearance(app),
    controls: isProfileId(r.controls) ? r.controls : defaultControls(kind),
    lang: r.lang === 'en' ? 'en' : 'ru',
    ...(cleanAge(r.age) !== undefined ? { age: cleanAge(r.age) } : {}),
  };
}

export function loadBook(store: StorageLike): ProfileBook {
  try {
    const raw = JSON.parse(store.getItem(BOOK_KEY) ?? 'null') as { list?: unknown[]; active?: unknown } | null;
    const list = (raw?.list ?? []).map(sanitizeProfile).filter((p): p is DeviceProfile => !!p).slice(0, 8);
    const active = typeof raw?.active === 'string' && list.some((p) => p.id === raw.active) ? raw.active : null;
    return { v: 1, list, active };
  } catch {
    return emptyBook();
  }
}

export function saveBook(store: StorageLike, book: ProfileBook): void {
  try {
    store.setItem(BOOK_KEY, JSON.stringify(book));
  } catch {
    /* storage full or blocked: the profile simply is not remembered */
  }
}

export const MAX_PROFILES = 8;

export function newProfileId(rng: () => number, taken: string[]): string {
  let id: string;
  do id = 'p' + Math.floor(rng() * 36 ** 5).toString(36).padStart(5, '0');
  while (taken.includes(id));
  return id;
}

export function makeProfile(book: ProfileBook, o: { name: string; kind: ProfileKind; app?: Appearance; lang?: 'ru' | 'en'; controls?: ProfileId; age?: number }, rng: () => number): DeviceProfile {
  const age = cleanAge(o.age);
  return {
    id: newProfileId(rng, book.list.map((p) => p.id)),
    name: cleanName(o.name),
    kind: o.kind,
    app: encodeAppearance(sanitizeAppearance(o.app ?? defaultAppearance(bodyOfKind(o.kind)), defaultAppearance(bodyOfKind(o.kind)))),
    controls: o.controls ?? defaultControls(o.kind),
    lang: o.lang ?? 'ru',
    ...(age !== undefined ? { age } : {}),
  };
}

export function upsertProfile(book: ProfileBook, p: DeviceProfile): ProfileBook {
  const i = book.list.findIndex((x) => x.id === p.id);
  const list = i >= 0 ? book.list.map((x) => (x.id === p.id ? p : x)) : [...book.list, p].slice(0, MAX_PROFILES);
  return { ...book, list };
}

export function removeProfile(book: ProfileBook, id: string): ProfileBook {
  const list = book.list.filter((p) => p.id !== id);
  return { v: 1, list, active: book.active === id ? null : book.active };
}

export function setActive(book: ProfileBook, id: string): ProfileBook {
  return book.list.some((p) => p.id === id) ? { ...book, active: id } : book;
}

/** An existing save with no profiles becomes the "Dad" profile: default look, adult, the language of the phone. */
export function migrateToDad(book: ProfileBook, o: { name?: string; lang: 'ru' | 'en'; hadSave: boolean }, rng: () => number): ProfileBook {
  if (book.list.length || !o.hadSave) return book;
  const dad = makeProfile(book, { name: o.name || (o.lang === 'ru' ? 'Папа' : 'Dad'), kind: 'adult', lang: o.lang }, rng);
  return { v: 1, list: [dad], active: dad.id };
}

/** What a profile tells the server when it logs in. */
export function identityOf(p: DeviceProfile): { name: string; profile: 'adult' | 'child'; kind: ProfileKind; char: 'hero' | 'jacqueline'; app: string; guest: boolean } {
  return { name: p.name, profile: p.kind === 'adult' || p.kind === 'guest' ? 'adult' : 'child', kind: p.kind, char: 'hero', app: p.app, guest: p.kind === 'guest' };
}

/** Each profile logs in to the server as its own player: token, room and identity live under its own keys.
 *  Without a profile (tests, old links) the plain keys are used, exactly as before. */
export function scopedStorage(base: StorageLike, profileId: string | null): StorageLike {
  if (!profileId) return base;
  const k = (key: string) => `tf.p.${profileId}.${key}`;
  return { getItem: (key) => base.getItem(k(key)), setItem: (key, v) => base.setItem(k(key), v), removeItem: (key) => base.removeItem(k(key)) };
}

export function lookOf(p: DeviceProfile) {
  return toHeroLook(decodeAppearance(p.app) ?? defaultAppearance());
}

/** Export code: the profile as one text line a person can copy to another phone. */
export function exportProfile(p: DeviceProfile): string {
  const h = hintStore() ? hintsOf(hintStore()!, p.id) : {}; // ==== LEAD ==== S-052cb51
  const json = JSON.stringify({ n: p.name, k: p.kind, a: p.app, c: p.controls, l: p.lang, ...(p.age !== undefined ? { g: p.age } : {}), ...(Object.keys(h).length ? { h } : {}) });
  return 'TFP1.' + btoa(unescape(encodeURIComponent(json)));
}

export function importProfile(code: string, book: ProfileBook, rng: () => number): DeviceProfile | null {
  const m = /^TFP1\.([A-Za-z0-9+/=]+)$/.exec(code.trim());
  if (!m) return null;
  try {
    const j = JSON.parse(decodeURIComponent(escape(atob(m[1]!)))) as Record<string, unknown>;
    const kind: ProfileKind = j.k === 'child' || j.k === 'toddler' || j.k === 'guest' ? j.k : 'adult';
    const made = makeProfile(book, { name: cleanName(j.n), kind, app: decodeAppearance(j.a) ?? undefined, lang: j.l === 'en' ? 'en' : 'ru', controls: isProfileId(j.c) ? j.c : undefined, age: cleanAge(j.g) }, rng);
    if (hintStore() && j.h) adoptHints(hintStore()!, made.id, j.h); // ==== LEAD ==== S-052cb51
    return made;
  } catch {
    return null;
  }
}

export { BODY_KINDS };
