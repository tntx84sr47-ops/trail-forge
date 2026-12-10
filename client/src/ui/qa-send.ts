/**
 * QA-INBOX-1 (LIVEOPS): «Send to the studio» inside the in-game QA window (client/src/ui/qa-tester.ts).
 * Before: the owner had to copy a wall of text and paste it into a chat from the phone. Now one tap sends the same
 * report (+ a game screenshot taken when the QA window opened) to the server's QA inbox and shows a short code
 * (QA-XXXX-XXXX) to say or paste instead. Agents fetch it with `npm run qa:pull <code>`.
 * Consent: nothing leaves the phone before the tap; the window says what is sent and for how long it is kept.
 * Offline: the report waits in an outbox (max 3) and goes out on the next start or when the network returns.
 * Own DOM inside the QA overlay; no game panels, no hot files.
 */
import { renderForCapture } from '../render/capture.ts'; // LEAD perf
import { checkQaSubmit, normalizeQaCode, QA_LIMITS, QA_VERSION, type QaSubmit } from '@shared/qa-inbox.ts';
import type { Game } from '@shared/index.ts';
import { serverUrl } from '../net/tf-client';
import { copyText } from '../bug-report';
import { getLocale } from '../i18n';
import { installQaRepro } from './qa-repro';
import { installServerHealth, watchHealthButton } from './server-health'; // ==== LIVEOPS ==== S-74384f6 ?health card, S-7b9e677 parent-menu button
import { askGrownUp, gateFor } from './qa-grownup.ts'; // ==== LIVEOPS ==== QA-INBOX-2 child gate
import { scrubContacts } from '@shared/report-gate.ts'; // ==== LIVEOPS ==== QA-INBOX-2
import { readKeep } from '../keep-storage'; // ==== LIVEOPS ==== KEEP-1

const K_DEVICE = 'tf-qa-device';
const K_OUTBOX = 'tf-qa-outbox';
const K_MINE = 'tf-qa-mine';
const OUTBOX_MAX = 3;
const MINE_MAX = 20;
const SHOT_W = 960;

export type QaMine = { code: string; at: number; cats: string[]; note: string };

/** ws(s)://host[:port]/tf-ws (or the ?server= override) → http(s)://host[:port]: where the QA inbox lives. */
export function qaHttpBase(loc: { protocol: string; host: string; search: string } = location, built = (import.meta.env.VITE_TF_SERVER as string | undefined) ?? ''): string {
  const ws = serverUrl(loc, built);
  return ws.replace(/^ws(s?):\/\//i, 'http$1://').replace(/\/tf-ws\/?$/, '').replace(/\/+$/, '');
}

const ls = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown): boolean {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};

export function qaDeviceKey(): string {
  let k = '';
  try {
    k = localStorage.getItem(K_DEVICE) ?? '';
  } catch {
    /* private mode: a fresh key per session is fine */
  }
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(k)) {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    k = 'd_' + Array.from(b, (x) => x.toString(36).padStart(2, '0')).join('').slice(0, 26);
    try {
      localStorage.setItem(K_DEVICE, k);
    } catch {
      /* ignore */
    }
  }
  return k;
}

export const qaMine = (): QaMine[] => ls.get<QaMine[]>(K_MINE, []).filter((m) => normalizeQaCode(m?.code));
function remember(m: QaMine): void {
  ls.set(K_MINE, [m, ...qaMine().filter((x) => x.code !== m.code)].slice(0, MINE_MAX));
}
function forget(code: string): void {
  ls.set(K_MINE, qaMine().filter((x) => x.code !== code));
}
export const qaOutbox = (): QaSubmit[] => ls.get<QaSubmit[]>(K_OUTBOX, []).filter((p) => p && p.v === QA_VERSION);

/** JPEG of the game canvas, at most SHOT_W wide, re-encoded smaller until it fits the inbox limit. Base64 without prefix. */
export function qaCanvasShot(canvas: HTMLCanvasElement | null): string | null {
  if (!canvas || !canvas.width) return null;
  try {
    const scale = Math.min(1, SHOT_W / canvas.width);
    const off = document.createElement('canvas');
    off.width = Math.max(64, Math.round(canvas.width * scale));
    off.height = Math.max(36, Math.round(canvas.height * scale));
    const ctx = off.getContext('2d');
    if (!ctx) return null;
    renderForCapture(); // LEAD perf: the canvas does not keep frames any more
    ctx.drawImage(canvas, 0, 0, off.width, off.height);
    for (const q of [0.72, 0.55, 0.4, 0.28]) {
      const b64 = off.toDataURL('image/jpeg', q).replace(/^data:image\/jpeg;base64,/, '');
      if ((b64.length / 4) * 3 <= QA_LIMITS.shotMax) return b64;
    }
  } catch {
    /* tainted or lost context: send without a picture */
  }
  return null;
}

export type QaSendResult = { ok: true; code: string } | { ok: false; queued: boolean; err: string };

async function post(base: string, payload: QaSubmit, timeoutMs = 15_000): Promise<{ status: number; body: Record<string, unknown> } | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${base}/qa/submit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal });
    return { status: r.status, body: (await r.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return null; // offline, DNS, CORS, timeout
  } finally {
    clearTimeout(timer);
  }
}

function enqueue(payload: QaSubmit): boolean {
  const box = [...qaOutbox(), payload].slice(-OUTBOX_MAX);
  if (ls.set(K_OUTBOX, box)) return true;
  // Storage full (the picture is the big part): keep the words, drop the picture.
  return ls.set(K_OUTBOX, box.map((p) => ({ ...p, shot: undefined })));
}

/** Send now; a network failure parks the report in the outbox. A refusal from the server (bad / too big / rate) is not retried. */
export async function sendQaReport(payload: QaSubmit, base = qaHttpBase()): Promise<QaSendResult> {
  const local = checkQaSubmit(payload);
  if ('err' in local) return { ok: false, queued: false, err: local.err };
  const r = await post(base, payload);
  if (r && r.status === 201 && typeof r.body.code === 'string') {
    remember({ code: r.body.code, at: Date.now(), cats: payload.cats, note: payload.note.slice(0, 60) });
    return { ok: true, code: r.body.code };
  }
  if (r && r.status < 500) return { ok: false, queued: false, err: String(r.body.err ?? r.status) };
  return { ok: false, queued: enqueue(payload), err: r ? `http_${r.status}` : 'offline' };
}

/** Try every parked report once; returns the codes that went out. */
export async function flushQaOutbox(base = qaHttpBase()): Promise<string[]> {
  const box = qaOutbox();
  if (!box.length) return [];
  const sent: string[] = [];
  const keep: QaSubmit[] = [];
  for (const p of box) {
    const r = await post(base, p);
    if (r && r.status === 201 && typeof r.body.code === 'string') {
      remember({ code: r.body.code, at: Date.now(), cats: p.cats, note: p.note.slice(0, 60) });
      sent.push(r.body.code);
    } else if (!r || r.status >= 500) keep.push(p); // still offline: try later; a 4xx refusal is dropped
  }
  ls.set(K_OUTBOX, keep);
  return sent;
}

export async function deleteQaReport(code: string, base = qaHttpBase()): Promise<boolean> {
  try {
    const r = await fetch(`${base}/qa/r/${code}`, { method: 'DELETE', headers: { 'x-qa-device': qaDeviceKey() } });
    if (r.status === 200 || r.status === 404) forget(code); // 404: already gone (expired) — nothing left to delete
    return r.status === 200;
  } catch {
    return false;
  }
}

const T = {
  send: ['📨 Отправить в студию', '📨 Send to the studio'],
  shot: ['Приложить снимок экрана игры', 'Attach a game screenshot'],
  consent: [
    'Уйдёт: этот отчёт, позиция в мире, версия игры и (если отмечено) снимок игры — без имён. Хранится 45 дней, удалить можно в «Мои отчёты».',
    'Sent: this report, your spot in the world, the game version and (if ticked) a game screenshot — no names. Kept 45 days; delete it in «My reports».',
  ],
  sending: ['Отправляю…', 'Sending…'],
  done: ['Отчёт у разработчиков. Код:', 'The studio has your report. Code:'],
  sayCode: ['Скажи или вставь этот код в чат — по нему откроют отчёт и снимок.', 'Say or paste this code in the chat — it opens the report and the picture.'],
  copyCode: ['Скопировать код', 'Copy code'],
  copied: ['Код скопирован', 'Code copied'],
  queued: ['Нет связи — отчёт сохранён и уйдёт сам, когда появится сеть.', 'No connection — the report is saved and goes out by itself when the network is back.'],
  failed: ['Сервер не принял отчёт', 'The server refused the report'],
  rate: ['Слишком много отчётов за час — подожди немного или скопируй отчёт.', 'Too many reports this hour — wait a bit or copy the report instead.'],
  mine: ['Мои отчёты', 'My reports'],
  none: ['Пока нет отправленных отчётов.', 'No reports sent yet.'],
  del: ['Удалить', 'Delete'],
  sentLater: ['Отчёт из очереди отправлен:', 'Queued report sent:'],
} as const;
const tr = (k: keyof typeof T): string => T[k][getLocale() === 'ru' ? 0 : 1];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const BTN = 'min-height:44px;padding:0 12px;border-radius:10px;border:1px solid #678;background:#232d31;color:inherit;font:600 14px system-ui;touch-action:manipulation';

export type QaSendCtx = {
  game: Game;
  info: { sha: string; version: string };
  /** The full plain-text report of the QA tester for this note. */
  text: (note: string) => string;
  /** Categories ticked in the QA window. */
  cats: () => string[];
  /** For tests / other hosts: where the inbox lives. */
  base?: () => string;
  toast?: (msg: string) => void;
};

/** Build the payload from the live game (no names: ids and numbers only, plus what the player typed). */
export function qaPayload(ctx: QaSendCtx, note: string, shot: string | null): QaSubmit {
  note = scrubContacts(note); // ==== LIVEOPS ==== QA-INBOX-2: no e-mails / phone numbers from the typed note
  const s = ctx.game.state;
  const p = s.player?.position;
  const st = s as unknown as { worldV?: number; familyMode?: boolean; parental?: { hardcoreUnlocked?: boolean }; netRoom?: string };
  const text = ctx.text(note) + `\nstorage kept: ${readKeep(localStorage)?.state ?? 'not asked yet'}`; // ==== LIVEOPS ==== KEEP-1: a 'my worlds vanished' report shows whether the phone kept its storage
  const tf = /TFREPORT1\.[A-Za-z0-9+/=]+/.exec(text)?.[0] ?? '';
  return {
    v: QA_VERSION,
    device: qaDeviceKey(),
    sha: ctx.info.sha,
    ver: ctx.info.version,
    lang: getLocale() === 'ru' ? 'ru' : 'en',
    cats: ctx.cats(),
    note: note.trim().slice(0, QA_LIMITS.noteMax),
    text: text.slice(0, QA_LIMITS.textMax),
    tf,
    screen: `${window.innerWidth}x${window.innerHeight}@${(window.devicePixelRatio || 1).toFixed(1)}`,
    pos: p ? { x: p.x, y: p.y, z: p.z } : undefined,
    world: { v: st.worldV ?? 1, mode: st.familyMode ? 'family' : st.parental?.hardcoreUnlocked ? 'hardcore' : 'classic', room: '' },
    shot: shot ?? undefined,
  };
}

/**
 * Hook from qa-tester.ts (one line, after its own button listener): every time the QA window opens, the game frame is
 * captured at once (before the player scrolls away) and the «Send to the studio» block is added to the window.
 */
export function installQaSend(btn: HTMLElement, ov: HTMLElement, ctx: QaSendCtx): () => void {
  const base = () => (ctx.base ? ctx.base() : qaHttpBase());
  const toast = ctx.toast ?? (() => {});
  let shot: string | null = null;
  let busy = false;

  const flush = () =>
    void flushQaOutbox(base()).then((codes) => {
      for (const c of codes) toast(`${tr('sentLater')} ${c}`);
    });
  const first = window.setTimeout(flush, 4000);
  const reproOff = installQaRepro(ctx.game, ctx.info, base()); // ?qa=QA-XXXX-XXXX: the studio reproduces a report
  installServerHealth(base()); // ==== LIVEOPS ==== S-74384f6 + S-740b41b: ?health = the owner's server card
  watchHealthButton(base); // ==== LIVEOPS ==== S-7b9e677: the same card from the parent menu
  window.addEventListener('online', flush);

  const renderMine = (host: HTMLElement) => {
    const mine = qaMine();
    host.innerHTML = mine.length
      ? mine
          .map(
            (m) => `<div data-qm="${m.code}" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:4px 0;border-top:1px solid #2c3a40">
          <b style="font:700 15px ui-monospace,monospace;letter-spacing:1px">${m.code}</b>
          <span style="opacity:.7;font-size:12px">${new Date(m.at).toLocaleString()} · ${esc(m.cats.join(', ') || '-')}${m.note ? ' · ' + esc(m.note) : ''}</span>
          <span style="flex:1"></span>
          <button type="button" data-qs="copy-code" data-code="${m.code}" style="${BTN}">${tr('copyCode')}</button>
          <button type="button" data-qs="del" data-code="${m.code}" style="${BTN}">${tr('del')}</button></div>`,
          )
          .join('')
      : `<div style="opacity:.7">${tr('none')}</div>`;
  };

  const mount = () => {
    const card = ov.firstElementChild as HTMLElement | null;
    if (!card || card.querySelector('#qaSend')) return;
    // Phone landscape (440 px high): the window scrolls, so nothing in it may shrink (the note field was squeezed to one
    // clipped line) and the action row stays pinned at the bottom with «Send» as its first, biggest button.
    for (const ch of Array.from(card.children)) (ch as HTMLElement).style.flexShrink = '0';
    const row = card.lastElementChild as HTMLElement | null;
    if (row) {
      row.style.cssText += ';position:sticky;bottom:-12px;margin:0 -12px -12px;padding:6px 12px 12px;background:#1b2428;border-top:1px solid #2c3a40;z-index:1';
      const send = document.createElement('button');
      send.type = 'button';
      send.dataset.qs = 'send';
      send.textContent = tr('send');
      send.style.cssText = `${BTN};flex:1.4;background:#2f6fb0;border:0;color:#fff;font-weight:800`;
      row.prepend(send);
    }
    const box = document.createElement('div');
    box.id = 'qaSend';
    box.style.cssText = 'display:flex;flex-direction:column;gap:6px;border:1px solid #2f6fb0;border-radius:10px;padding:8px;background:#162024;flex-shrink:0';
    box.innerHTML = `
      <label style="display:flex;gap:8px;align-items:center;min-height:32px"><input type="checkbox" id="qaShotOn" ${shot ? 'checked' : 'disabled'} style="width:22px;height:22px"> ${tr('shot')}</label>
      <div style="font-size:12px;opacity:.75">${tr('consent')}</div>
      <div id="qaSendOut" aria-live="polite"></div>
      <button type="button" data-qs="mine" style="${BTN}">${tr('mine')} (${qaMine().length})</button>
      <div id="qaMine" hidden></div>`;
    const note = card.querySelector('#qaNote');
    (note?.nextElementSibling ? card.insertBefore(box, note.nextElementSibling) : card.append(box));
  };

  const onBtn = () => {
    if (ov.hidden) return; // the tester just closed the window
    shot = qaCanvasShot(document.querySelector('#game-canvas') as HTMLCanvasElement | null);
    mount();
  };
  btn.addEventListener('click', onBtn);

  const onClick = async (e: Event) => {
    const el = (e.target as HTMLElement).closest('[data-qs]') as HTMLElement | null;
    if (!el) return;
    e.stopPropagation();
    const out = ov.querySelector('#qaSendOut') as HTMLElement | null;
    const what = el.dataset.qs;
    if (what === 'send' && !busy && out) {
      busy = true;
      const gate = gateFor(ctx.game.state.parental); // ==== LIVEOPS ==== QA-INBOX-2: a child / toddler needs a grown-up
      if (gate !== 'none') {
        out.scrollIntoView({ block: 'nearest' });
        const go = await askGrownUp(out, gate, ctx.game.state.parental.pinHash);
        if (!go) return void (busy = false);
      }
      (el as HTMLButtonElement).disabled = true;
      out.textContent = tr('sending');
      const note = (ov.querySelector('#qaNote') as HTMLTextAreaElement | null)?.value ?? '';
      const withShot = (ov.querySelector('#qaShotOn') as HTMLInputElement | null)?.checked ? shot : null;
      const r = await sendQaReport(qaPayload(ctx, note, withShot), base());
      busy = false;
      (el as HTMLButtonElement).disabled = false;
      if ('code' in r) {
        out.innerHTML = `<div>${tr('done')}</div>
          <div id="qaCode" style="font:800 28px ui-monospace,monospace;letter-spacing:2px;color:#ffe27a;user-select:all">${r.code}</div>
          <div style="font-size:12px;opacity:.8">${tr('sayCode')}</div>
          <button type="button" data-qs="copy-code" data-code="${r.code}" style="${BTN};margin-top:4px">${tr('copyCode')}</button>`;
        out.scrollIntoView({ block: 'nearest' });
        const mineBtn = ov.querySelector('[data-qs="mine"]');
        if (mineBtn) mineBtn.textContent = `${tr('mine')} (${qaMine().length})`;
      } else if ('err' in r) out.textContent = r.queued ? tr('queued') : /^rate/.test(r.err) ? tr('rate') : `${tr('failed')} (${r.err})`;
    } else if (what === 'copy-code' && el.dataset.code) {
      if (await copyText(el.dataset.code)) toast(tr('copied'));
    } else if (what === 'mine') {
      const host = ov.querySelector('#qaMine') as HTMLElement | null;
      if (host) {
        host.hidden = !host.hidden;
        if (!host.hidden) renderMine(host);
      }
    } else if (what === 'del' && el.dataset.code) {
      await deleteQaReport(el.dataset.code, base());
      const host = ov.querySelector('#qaMine') as HTMLElement | null;
      if (host) renderMine(host);
      const mineBtn = ov.querySelector('[data-qs="mine"]');
      if (mineBtn) mineBtn.textContent = `${tr('mine')} (${qaMine().length})`;
    }
  };
  ov.addEventListener('click', onClick);

  return () => {
    reproOff();
    window.clearTimeout(first);
    window.removeEventListener('online', flush);
    btn.removeEventListener('click', onBtn);
    ov.removeEventListener('click', onClick);
  };
}
