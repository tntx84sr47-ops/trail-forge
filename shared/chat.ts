import chatJson from '../data/chat.json';

const URL_RE = /https?:\/\/|www\.|[\w.-]+\.(com|net|org|ru|io)\b/i;

export function listNicknames(locale: 'ru' | 'en'): string[] {
  return chatJson.nicknames[locale] ?? chatJson.nicknames.en;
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
