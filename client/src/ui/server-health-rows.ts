/* ==== LIVEOPS ==== S-74384f6 + S-740b41b: the pure part of the owner's ?health card (rows and colours), no DOM / i18n. */
export type Level = 'ok' | 'warn' | 'bad' | 'info';
export type HealthRow = { key: string; ru: string; en: string; value: string; level: Level };

/** 0 green, 1–10 amber, more red (S-74384f6). */
export function countLevel(n: number): Level {
  if (!(n > 0)) return 'ok';
  return n <= 10 ? 'warn' : 'bad';
}
/** Real time between pump steps: ≈ 50 healthy; up to 100 a strain; more = the server cannot keep up (the deploy soak line). */
export function gapLevel(ms: number): Level {
  if (!(ms > 0)) return 'info';
  if (ms <= 60) return 'ok';
  return ms <= 100 ? 'warn' : 'bad';
}

/** S-e974f0b: one busy minute in a row is a blip (green); 2–5 in a row worth a look; longer = a real stall. */
export function busyRunLevel(n: number): Level {
  if (!(n > 1)) return 'ok';
  return n <= 5 ? 'warn' : 'bad';
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export function healthRows(h: Record<string, unknown>): HealthRow[] {
  const busy = num(h.busyMin24h);
  const cap = num(h.worldCapRefusals24h);
  const gap = num(h.pumpGapMs);
  const slow = num(h.physSlowSteps);
  const physErr = num(h.physErrorRooms);
  return [
    { key: 'busyMin24h', ru: 'Минут «сервер перегружен» за сутки', en: 'Busy-server minutes, 24 h', value: String(busy), level: countLevel(busy) },
    { key: 'worldCapRefusals24h', ru: 'Отказов «уже 5 миров» за сутки', en: '“Already 5 worlds” refusals, 24 h', value: String(cap), level: countLevel(cap) },
    // S-e974f0b (third: the two 24 h counts stay side by side): the longest stall among those minutes — one long stall reads «N of N», many blips «1 of N»
    { key: 'busyMax24h', ru: 'Самый долгий перегруз подряд, мин', en: 'Longest busy stretch, min', value: String(num(h.busyMax24h)), level: busyRunLevel(num(h.busyMax24h)) },
    {
      key: 'pumpGapMs',
      ru: 'Шаг сервера сейчас, мс (норма ≈ 50)',
      en: 'Server step now, ms (healthy ≈ 50)',
      value: gap > 0 ? String(gap) : '—', // 0 = nobody connected, the pump is resting
      level: gapLevel(gap),
    },
    { key: 'physSlowSteps', ru: 'Комнат с медленной физикой', en: 'Rooms with slow physics', value: String(slow), level: slow > 0 ? 'bad' : 'ok' },
    { key: 'physErrorRooms', ru: 'Комнат с ошибкой физики', en: 'Rooms with a physics error', value: String(physErr), level: physErr > 0 ? 'bad' : 'ok' },
    { key: 'players', ru: 'Игроков / комнат / соединений', en: 'Players / rooms / connections', value: `${num(h.players)} / ${num(h.rooms)} / ${num(h.conns)}`, level: 'info' },
    { key: 'commit', ru: 'Версия сервера', en: 'Server version', value: String(h.commit ?? '—').slice(0, 12), level: 'info' },
  ];
}

/** The worst colour of the card (its border). */
export function worst(rows: HealthRow[]): Level {
  if (rows.some((r) => r.level === 'bad')) return 'bad';
  return rows.some((r) => r.level === 'warn') ? 'warn' : 'ok';
}

export const LEVEL_COLOR: Record<Level, string> = { ok: '#5fd07a', warn: '#ffb35a', bad: '#ff5c5c', info: '#c8d4cc' };

/** S-4a9494b: the card's ⏸ / ▶ button — stops the 10 s refresh while the owner reads, starts it again (reading at once). */
export function pauseButton(paused: boolean, lang: 'ru' | 'en'): { icon: string; label: string; note: string } {
  if (paused) return { icon: '▶', label: lang === 'ru' ? 'Обновлять снова' : 'Resume updates', note: lang === 'ru' ? '⏸ пауза' : '⏸ paused' };
  return { icon: '⏸', label: lang === 'ru' ? 'Пауза обновления' : 'Pause updates', note: '' };
}

/* S-36e7c79: the last level the card read, kept on this phone, shown as a dot on the parent menu's 🩺 button. */
export const HEALTH_LAST_KEY = 'tf_health_last';
export const HEALTH_DOT_STALE_MS = 24 * 60 * 60 * 1000;
export type HealthLast = { level: Level; at: number };

export function parseHealthLast(raw: string | null): HealthLast | null {
  try {
    const v = JSON.parse(raw ?? 'null') as Partial<HealthLast> | null;
    if (!v || !['ok', 'warn', 'bad'].includes(String(v.level)) || typeof v.at !== 'number' || !Number.isFinite(v.at)) return null;
    return { level: v.level as Level, at: v.at };
  } catch {
    return null;
  }
}

/** The dot for the button: colour + a tooltip «last check 5 min ago». Older than a day → grey (it may have changed). */
export function healthDot(last: HealthLast | null, now: number, lang: 'ru' | 'en'): { level: Level | 'stale'; color: string; title: string } | null {
  if (!last) return null;
  const min = Math.max(0, Math.round((now - last.at) / 60_000));
  const ago =
    min < 1 ? (lang === 'ru' ? 'только что' : 'just now')
    : min < 60 ? (lang === 'ru' ? `${min} мин назад` : `${min} min ago`)
    : min < 1440 ? (lang === 'ru' ? `${Math.floor(min / 60)} ч назад` : `${Math.floor(min / 60)} h ago`)
    : lang === 'ru' ? 'больше суток назад' : 'over a day ago';
  const word = { ok: { ru: 'всё хорошо', en: 'all fine' }, warn: { ru: 'стоит взглянуть', en: 'worth a look' }, bad: { ru: 'проблема', en: 'trouble' }, info: { ru: '', en: '' } }[last.level][lang];
  const title = lang === 'ru' ? `Последняя проверка: ${word}, ${ago}` : `Last check: ${word}, ${ago}`;
  if (now - last.at > HEALTH_DOT_STALE_MS) return { level: 'stale', color: '#8a948f', title };
  return { level: last.level, color: LEVEL_COLOR[last.level], title };
}

/** E2E-SWEEP-REST: the card reads /health every 10 s; a read still in flight when the card is closed (or overtaken by a
    newer read on a slow line) must not paint or remember its level afterwards — it would overwrite a newer fact (the
    🩺 dot turned back to «ok» after the card was closed). begin() before the fetch, current(t) after it. */
export function readGate(): { begin: () => number; current: (t: number) => boolean; close: () => void } {
  let last = 0;
  let open = true;
  return {
    begin: () => ++last,
    current: (t) => open && t === last,
    close: () => {
      open = false;
    },
  };
}
