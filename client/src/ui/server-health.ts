/* ==== LIVEOPS ==== S-74384f6 + S-740b41b: the owner's server health card.
   Open the game with ?health (…/game/?health): a small card over the game reads the room server's /health every 10 s
   and shows the numbers that matter to a family, coloured — green fine, amber worth a look, red trouble.
   busyMin24h and worldCapRefusals24h sit side by side (how often it was slow / how often a world was refused).
   Numbers only, like /health itself: no room codes, no players. RU / EN. */
import { getLocale } from '../i18n';
import { healthRows, worst, pauseButton, healthDot, parseHealthLast, readGate, HEALTH_LAST_KEY, LEVEL_COLOR, type Level } from './server-health-rows';
export { countLevel, gapLevel, healthRows, worst, pauseButton, healthDot, parseHealthLast, HEALTH_LAST_KEY, LEVEL_COLOR } from './server-health-rows';

export const REFRESH_MS = 10_000;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const T = {
  title: { ru: 'Сервер', en: 'Server' },
  loading: { ru: 'Читаю /health…', en: 'Reading /health…' },
  down: { ru: 'Сервер не отвечает', en: 'The server does not answer' },
  none: { ru: 'Адрес сервера не задан в этой сборке', en: 'This build has no server address' },
  at: { ru: 'обновлено', en: 'updated' },
};

/** S-36e7c79: keep the level of the card's last read on this phone and repaint the 🩺 button's dot. */
function remember(level: Level): void {
  try {
    localStorage.setItem(HEALTH_LAST_KEY, JSON.stringify({ level, at: Date.now() }));
  } catch {
    /* private mode: the card still shows it */
  }
  paintDot();
}
export const HEALTH_DOT_ATTR = 'data-health-dot';
function paintDot(): void {
  const b = document.getElementById(HEALTH_BTN_ID);
  if (!b) return;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(HEALTH_LAST_KEY);
  } catch {
    /* no storage */
  }
  const lang = getLocale() === 'ru' ? 'ru' : 'en';
  const d = healthDot(parseHealthLast(raw), Date.now(), lang);
  const old = b.querySelector<HTMLElement>(`[${HEALTH_DOT_ATTR}]`);
  if (old && d && old.getAttribute(HEALTH_DOT_ATTR) === d.level && old.title === d.title) return; // unchanged: no mutation (the panel observer calls this)
  old?.remove();
  if (!d) return;
  const dot = document.createElement('span');
  dot.setAttribute(HEALTH_DOT_ATTR, d.level);
  dot.setAttribute('aria-label', d.title);
  dot.title = d.title;
  dot.style.cssText = `display:inline-block;width:12px;height:12px;margin-left:8px;border-radius:50%;vertical-align:middle;background:${d.color};box-shadow:0 0 0 2px rgba(0,0,0,.35)`;
  b.append(dot);
}

/** ?health → the card. `base` is the server's http(s) address (qaHttpBase). Returns a remover. */
export function installServerHealth(base: string, search = location.search, fetchFn: typeof fetch = (...a) => fetch(...a)): () => void {
  if (!new URLSearchParams(search).has('health')) return () => {};
  const L = getLocale() === 'ru' ? 'ru' : 'en';
  const card = document.createElement('div');
  card.id = 'tfServerHealth';
  card.setAttribute('role', 'status');
  card.style.cssText =
    'position:fixed;right:max(10px,env(safe-area-inset-right));top:max(44px,env(safe-area-inset-top));z-index:69;width:min(360px,92vw);max-height:80vh;overflow:auto;padding:8px 10px;border-radius:12px;background:rgba(16,22,26,.94);border:2px solid #567;color:#e8f0e0;font:13px system-ui;pointer-events:auto';
  document.body.append(card);
  let timer = 0;
  let paused = false; // S-4a9494b
  const gate = readGate(); // a read that lands after ✕ or after a newer read is dropped
  const btnCss = 'min-width:36px;min-height:36px;border-radius:10px;border:1px solid #678;background:#232d31;color:inherit;font:600 14px system-ui';
  const pauseHtml = () => {
    const p = pauseButton(paused, L);
    return `<span data-sh="note" style="font-size:11px;color:#ffb35a">${p.note}</span><button type="button" data-sh="pause" aria-label="${p.label}" title="${p.label}" style="${btnCss}">${p.icon}</button>`;
  };
  const head = (extra: string) =>
    `<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><b style="font-size:15px">🩺 ${T.title[L]}</b><span style="flex:1;opacity:.7;font-size:11px">${extra}</span>${base ? pauseHtml() : ''}<button type="button" data-sh="close" aria-label="✕" style="min-width:36px;min-height:36px;border-radius:10px;border:1px solid #678;background:#232d31;color:inherit;font:600 14px system-ui">✕</button></div>`;
  const read = async () => {
    if (!base) {
      card.innerHTML = head('') + `<div>${T.none[L]}</div>`;
      return;
    }
    const t = gate.begin();
    try {
      const r = await fetchFn(`${base}/health`, { cache: 'no-store' });
      const body = (await r.json()) as Record<string, unknown>;
      if (!gate.current(t)) return;
      const rows = healthRows(body);
      const now = new Date();
      card.style.borderColor = LEVEL_COLOR[worst(rows)];
      card.dataset.level = worst(rows);
      remember(worst(rows)); // S-36e7c79
      card.innerHTML =
        head(`${T.at[L]} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`) +
        rows
          .map(
            (row) =>
              `<div data-row="${row.key}" data-level="${row.level}" style="display:flex;gap:8px;align-items:baseline;padding:3px 0;border-top:1px solid rgba(255,255,255,.08)"><span style="flex:1">${esc(row[L])}</span><b style="font:800 15px ui-monospace,monospace;color:${LEVEL_COLOR[row.level]}">${esc(row.value)}</b></div>`,
          )
          .join('');
    } catch {
      if (!gate.current(t)) return;
      card.style.borderColor = LEVEL_COLOR.bad;
      card.dataset.level = 'bad';
      remember('bad'); // S-36e7c79: «does not answer» is trouble too
      card.innerHTML = head('') + `<div style="color:${LEVEL_COLOR.bad}">${T.down[L]}</div>`;
    }
  };
  card.innerHTML = head('') + `<div>${T.loading[L]}</div>`;
  void read();
  timer = window.setInterval(() => void read(), REFRESH_MS);
  // S-6dd1a16: no /health reads while the page is hidden (phone locked, another app) — the battery; shown again and not
  // paused → it reads at once and refreshes as before.
  const onVis = () => {
    window.clearInterval(timer);
    if (document.hidden || paused) return;
    void read();
    timer = window.setInterval(() => void read(), REFRESH_MS);
  };
  document.addEventListener('visibilitychange', onVis);
  const off = () => {
    gate.close();
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVis);
    card.remove();
  };
  card.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    if (el.closest('[data-sh="close"]')) return off();
    if (!el.closest('[data-sh="pause"]')) return;
    // S-4a9494b: ⏸ stops the refresh (the numbers stay as read); ▶ reads at once and refreshes every 10 s again
    paused = !paused;
    window.clearInterval(timer);
    if (paused) card.dataset.paused = '1';
    else delete card.dataset.paused;
    const p = pauseButton(paused, L);
    const b = card.querySelector<HTMLButtonElement>('[data-sh="pause"]');
    if (b) Object.assign(b, { textContent: p.icon, title: p.label }).setAttribute('aria-label', p.label);
    const note = card.querySelector('[data-sh="note"]');
    if (note) note.textContent = p.note;
    if (!paused && !document.hidden) {
      void read();
      timer = window.setInterval(() => void read(), REFRESH_MS);
    }
  });
  for (const ev of ['touchstart', 'pointerdown'] as const) card.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  return off;
}

/* ==== LIVEOPS ==== S-7b9e677: a «🩺 Server» button in the parent menu (LEAD's Parental panel, next to the profile and
   PIN) opens the same card in place, no reload. Added from here when the panel renders its profile select; the panel's
   own code is not touched. */
export const HEALTH_BTN_ID = 'tfHealthBtn';
const BTN_LABEL = { ru: '🩺 Сервер: состояние', en: '🩺 Server health' };

export function watchHealthButton(base: () => string, panel: HTMLElement | null = document.getElementById('panel')): () => void {
  if (!panel) return () => {};
  let off: (() => void) | null = null;
  const add = () => {
    const prof = panel.querySelector('#prof');
    if (prof && panel.querySelector(`#${HEALTH_BTN_ID}`)) return paintDot(); // S-36e7c79: the panel re-rendered → fresh dot
    if (!prof) return;
    const host = prof.closest('details') ?? prof.parentElement;
    if (!host) return;
    const row = document.createElement('div');
    row.className = 'row';
    const b = document.createElement('button');
    b.type = 'button';
    b.id = HEALTH_BTN_ID;
    b.textContent = BTN_LABEL[getLocale() === 'ru' ? 'ru' : 'en'];
    b.addEventListener('click', () => {
      if (document.getElementById('tfServerHealth')) return;
      off = installServerHealth(base(), '?health');
    });
    row.append(b);
    host.append(row);
    paintDot(); // S-36e7c79
  };
  const mo = new MutationObserver(add);
  mo.observe(panel, { childList: true, subtree: true });
  add();
  return () => {
    mo.disconnect();
    off?.();
  };
}
