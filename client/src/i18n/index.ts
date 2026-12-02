import en from './en.json';
import ru from './ru.json';

export type Locale = 'ru' | 'en';
type Dict = Record<string, string>;

const tables: Record<Locale, Dict> = { en, ru };

let locale: Locale = detectLocale();

function detectLocale(): Locale {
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

export function t(key: string): string {
  return tables[locale][key] ?? tables.en[key] ?? key;
}

export function has(key: string): boolean {
  return key in tables[locale] || key in tables.en;
}
