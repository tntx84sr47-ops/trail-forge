import chatJson from '../data/chat.json';

const URL_RE = /https?:\/\/|www\.|[\w.-]+\.(com|net|org|ru|io)\b/i;

export function listNicknames(locale: 'ru' | 'en'): string[] {
  return chatJson.nicknames[locale] ?? chatJson.nicknames.en;
}

/** First catalog nick for the locale (RU «Следопыт», EN «Trailhand»). */
export function defaultNickname(locale: 'ru' | 'en'): string {
  return listNicknames(locale)[0] ?? 'Trailhand';
}

/**
 * Keep a catalog nick when the UI language flips: Trailhand ↔ Следопыт by index.
 * Free names (owner 2026-12-03) and unknown strings stay as-is.
 */
export function localizeNickname(name: string, locale: 'ru' | 'en'): string {
  const n = (name || '').trim();
  if (!n) return defaultNickname(locale);
  const here = listNicknames(locale);
  if (here.includes(n)) return n;
  const en = listNicknames('en');
  const ru = listNicknames('ru');
  const i = en.indexOf(n);
  if (locale === 'ru' && i >= 0 && ru[i]) return ru[i]!;
  const j = ru.indexOf(n);
  if (locale === 'en' && j >= 0 && en[j]) return en[j]!;
  return n;
}

export function listPhrases(locale: 'ru' | 'en'): string[] {
  return chatJson.phrases[locale] ?? chatJson.phrases.en;
}

export function listEmoji(): string[] {
  return chatJson.emoji;
}

/** Reject free text / links — only allow catalog phrase or single emoji. */
export function validateChatMessage(raw: string, locale: 'ru' | 'en'): { ok: true; text: string } | { ok: false; reason: string } {
  const text = (raw || '').trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (text.length > 40) return { ok: false, reason: 'too_long' };
  if (URL_RE.test(text) || text.includes('/') || text.includes('\\')) return { ok: false, reason: 'link' };
  if (listEmoji().includes(text)) return { ok: true, text };
  if (listPhrases(locale).includes(text)) return { ok: true, text };
  return { ok: false, reason: 'free_text' };
}

export function validateNickname(name: string, locale: 'ru' | 'en'): boolean {
  return listNicknames(locale).includes(name.trim());
}

/** Wire key for the multiplayer `say` message: catalog index, so every client shows its own language. */
export function phraseKey(text: string, locale: 'ru' | 'en'): string | null {
  const pi = listPhrases(locale).indexOf(text);
  if (pi >= 0) return `ph${pi}`;
  const ei = listEmoji().indexOf(text);
  return ei >= 0 ? `em${ei}` : null;
}

export function phraseFromKey(key: string, locale: 'ru' | 'en'): string | null {
  const m = /^(ph|em)(\d{1,2})$/.exec(key);
  if (!m) return null;
  const list = m[1] === 'ph' ? listPhrases(locale) : listEmoji();
  return list[Number(m[2])] ?? null;
}
