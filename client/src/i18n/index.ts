import en from './en.json';
import ru from './ru.json';
import { canonText, isCanonRef } from './canon.ts';

export type Locale = 'ru' | 'en';
type Dict = Record<string, string>;

const tables: Record<Locale, Dict> = { en, ru };

let locale: Locale = detectLocale();

function detectLocale(): Locale {
  // LEAD: `?lang=ru|en` wins for this page (QA, screenshots, links); it is not saved, the player's own choice stays in localStorage
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
    if (q === 'ru' || q === 'en') return q;
  } catch { /* no location */ }
  const saved = localStorage.getItem('tf.locale');
  if (saved === 'ru' || saved === 'en') return saved;
  return navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export function getLocale(): Locale {
  return locale;
}

export function setLocale(next: Locale): void {
  locale = next;
  localStorage.setItem('tf.locale', next);
  document.documentElement.lang = next;
}

/** A table value can point at the story canon (`@canon:page:iva_01`), so the canon files stay the only copy of those words. */
function resolve(raw: string): string {
  if (!isCanonRef(raw)) return raw;
  const cost = raw.includes('|') ? t(raw.split('|')[1]!) : '';
  return canonText(cost ? `${raw.split('|')[0]}|${cost}` : raw, locale) ?? raw;
}

export function t(key: string): string {
  if (isCanonRef(key)) return resolve(key);
  const v = tables[locale][key] ?? tables.en[key] ?? key;
  return isCanonRef(v) ? resolve(v) : v;
}

export function has(key: string): boolean {
  return key in tables[locale] || key in tables.en;
}
