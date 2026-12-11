/**
 * LIVEOPS S-ff90c36 (pure + localStorage): the «a child tried to enter this Hardcore world» notices (S-279a028) this
 * phone was told about, kept so a parent can look back in the parent panel. Only on this phone, at most 10, newest first.
 * Holds just the name the hub sent and the time — nothing else about the child.
 */
export const REFUSAL_LOG_KEY = 'tf_refusals';
export const REFUSAL_LOG_MAX = 10;
export type Refusal = { name: string; at: number };

export function addRefusal(list: readonly Refusal[], r: Refusal, max = REFUSAL_LOG_MAX): Refusal[] {
  return [{ name: String(r.name).slice(0, 24), at: r.at }, ...list].slice(0, max);
}

export function readRefusals(store: Pick<Storage, 'getItem'> = localStorage): Refusal[] {
  try {
    const v = JSON.parse(store.getItem(REFUSAL_LOG_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.name === 'string' && typeof x.at === 'number').slice(0, REFUSAL_LOG_MAX) : [];
  } catch {
    return [];
  }
}

export function recordRefusal(name: string, at = Date.now(), store: Pick<Storage, 'getItem' | 'setItem'> = localStorage): void {
  try {
    store.setItem(REFUSAL_LOG_KEY, JSON.stringify(addRefusal(readRefusals(store), { name, at })));
  } catch {
    /* storage full / private mode: the toast was still shown */
  }
}

/** «Аня — сегодня 21:14» / «Аня — 08.12 21:14». */
export function refusalLine(r: Refusal, now: number, lang: 'ru' | 'en'): string {
  const d = new Date(r.at);
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const sameDay = new Date(now).toDateString() === d.toDateString();
  const day = sameDay ? (lang === 'ru' ? 'сегодня' : 'today') : `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
  return `${r.name || (lang === 'ru' ? 'Ребёнок' : 'A child')} — ${day} ${hm}`;
}

/** S-bf177b7: the parent wipes this phone's list (the «🧹 Clear» button under it). */
export function clearRefusals(store: Pick<Storage, 'removeItem'> = localStorage): void {
  try {
    store.removeItem(REFUSAL_LOG_KEY);
  } catch {
    /* private mode: nothing was kept anyway */
  }
}

/** S-bf177b7: two taps so a stray tap does not wipe it — the first arms (3 s), the second clears. */
export const CLEAR_ARM_MS = 3000;
export function clearLabel(armed: boolean, lang: 'ru' | 'en'): string {
  if (armed) return lang === 'ru' ? '🧹 Точно очистить? Нажми ещё раз' : '🧹 Really clear? Tap again';
  return lang === 'ru' ? '🧹 Очистить список' : '🧹 Clear the list';
}
