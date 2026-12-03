/**
 * Story canon (owner's data/story/*.json) read at render time, so the canon files are the single source of the words:
 * a card line is `@canon:line:<scene>:<index>`, a diary page `@canon:page:<id>`, a choice `@canon:choice:<scene>:<id>`
 * (optionally `|<i18n key>` to append a cost). No DOM here, so tests can import it.
 */
import act1 from '../../../data/story/act1-dialog.json';
import journal from '../../../data/story/journal.json';

export type CanonLocale = 'ru' | 'en';
type Pair = { ru: string; en: string };
interface Scene {
  id: string;
  lines: { who: string; ru: string; en: string }[];
  choices?: { id: string; ru: string; en: string }[];
}

const scenes = new Map<string, Scene>((act1.scenes as Scene[]).map((s) => [s.id, s]));
const pages = new Map<string, { n: number; ru: { title: string; text: string }; en: { title: string; text: string } }>(
  journal.pages.map((p) => [p.id, p]),
);
const speakers = act1.speakers as Record<string, Pair>;

export const CANON_PREFIX = '@canon:';
export const isCanonRef = (s: string): boolean => s.startsWith(CANON_PREFIX);

const PAGE_WORD: Pair = { ru: 'Ива, страница', en: 'Iva, page' };
const PAGE_SPEAKER: Pair = { ru: 'Страница Ивы', en: "Iva's page" };

export function canonPageText(id: string, locale: CanonLocale): string | null {
  const p = pages.get(id);
  if (!p) return null;
  return `${PAGE_WORD[locale]} ${p.n}: «${p[locale].title}» ${p[locale].text}`;
}

/** Text of a canon reference, or null when the reference does not resolve (a test guards every used one). */
export function canonText(ref: string, locale: CanonLocale): string | null {
  if (!isCanonRef(ref)) return null;
  const [body, extra] = ref.slice(CANON_PREFIX.length).split('|');
  const [kind, a, b] = body!.split(':');
  if (kind === 'line') {
    const l = scenes.get(a!)?.lines[Number(b)];
    return l ? l[locale] : null;
  }
  if (kind === 'page') return canonPageText(a!, locale);
  if (kind === 'choice') {
    const c = scenes.get(a!)?.choices?.find((x) => x.id === b);
    return c ? c[locale] + (extra ? ` (${extra})` : '') : null;
  }
  return null;
}

/** Canon speaker id of a card line (`hero`, `marta`, `iva` ...), or null for a non-canon line. */
export function canonWho(ref: string): string | null {
  if (!isCanonRef(ref)) return null;
  const [kind, a, b] = ref.slice(CANON_PREFIX.length).split('|')[0]!.split(':');
  if (kind === 'page') return 'iva_page';
  if (kind !== 'line') return null;
  return scenes.get(a!)?.lines[Number(b)]?.who ?? null;
}

export function canonSpeakerName(who: string, locale: CanonLocale): string | null {
  if (who === 'iva_page') return PAGE_SPEAKER[locale];
  return speakers[who]?.[locale] ?? null;
}

export function canonSceneLength(id: string): number {
  return scenes.get(id)?.lines.length ?? 0;
}
