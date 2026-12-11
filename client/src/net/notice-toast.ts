/**
 * LIVEOPS S-279a028: hub notices for the grown-ups of a room, shown as the panels' one-line toast.
 * 'child_hardcore': a child profile tried to enter this Hardcore world and was refused (adults-only).
 * 'ask_bring' (S-679472b): a family member asks this phone's player to bring an item; 'ask_sent' / 'ask_offline' / 'ask_slow' answer the asker.
 */
import type { NetEvent } from './tf-client';
import { getLocale, t } from '../i18n';
import { localToast, nameOf } from '../ui/panels/text';
import { noticeText } from './notice-text';
import { approach, nearestBoxWith } from './ask-where';
import { readRefusals, recordRefusal, refusalLine, clearRefusals, clearLabel, CLEAR_ARM_MS } from './refusal-log';
import { CONTAINER_IDS } from '@shared/container.ts';

type GameLike = {
  state: { childMode?: boolean; player: { position: { x: number; z: number } }; builds: { id: string; x: number; z: number; store?: { slots: { id: string; qty: number }[] } }[] };
  command(c: { type: 'walkTo'; x: number; z: number }): void;
};

export const ASK_WHERE_ID = 'tfAskWhere';
export const ASK_WHERE_MS = 12_000; // a child reads the line first, then looks for the button

export function mountNoticeToasts(net: { on(fn: (e: NetEvent) => void): unknown }, getGame?: () => GameLike | null | undefined): void {
  watchRefusalList(); // S-ff90c36
  net.on((e) => {
    if (e.k !== 'notice') return;
    const txt = noticeText(e.code, e.name, t, e.item, nameOf);
    if (txt) localToast(txt, 6000);
    if (e.code === 'ask_bring' && e.item) askWhere(getGame?.(), e.item); // S-920c501
    if (e.code === 'child_hardcore') recordRefusal(e.name); // S-ff90c36
  });
}

/** S-920c501: a child asked to bring something gets «🧭 Где это?» when a crate within reach of a walk holds it;
 *  a tap walks there (the child map's walkTo). Grown-ups and «no such box» get the plain line only. */
function askWhere(game: GameLike | null | undefined, item: string): void {
  document.getElementById(ASK_WHERE_ID)?.remove();
  if (!game?.state.childMode) return;
  const box = nearestBoxWith(game.state.builds ?? [], item, game.state.player.position, CONTAINER_IDS);
  if (!box) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.id = ASK_WHERE_ID;
  b.textContent = getLocale() === 'ru' ? `🧭 Где это? · ${Math.round(box.d)} м` : `🧭 Where is it? · ${Math.round(box.d)} m`;
  b.style.cssText =
    'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(max(12px, env(safe-area-inset-bottom)) + 126px);z-index:71;min-height:48px;padding:0 18px;border-radius:24px;border:2px solid #f2c14e;background:rgba(8,14,11,.94);color:#fff3cf;font:700 17px Outfit,system-ui,sans-serif;touch-action:manipulation;pointer-events:auto';
  const timer = window.setTimeout(() => b.remove(), ASK_WHERE_MS);
  for (const ev of ['touchstart', 'pointerdown'] as const) b.addEventListener(ev, (x) => x.stopPropagation(), { passive: true });
  b.addEventListener('click', (x) => {
    x.stopPropagation();
    window.clearTimeout(timer);
    b.remove();
    const p = approach(box, game.state.player.position);
    game.command({ type: 'walkTo', x: p.x, z: p.z });
  });
  document.body.appendChild(b);
}

/* ==== LIVEOPS ==== S-ff90c36: the parent panel's «Playing together» section lists those refusals (added from here when
   the panel renders; LEAD's panel code is not touched). Nothing recorded → nothing shown. */
export const REFUSALS_ID = 'tfRefusals';
export function watchRefusalList(panel: HTMLElement | null = document.getElementById('panel')): void {
  if (!panel) return;
  const add = () => {
    const host = panel.querySelector('details[data-sec="coop"]');
    if (!host || host.querySelector(`#${REFUSALS_ID}`)) return;
    const list = readRefusals();
    if (!list.length) return;
    const lang = getLocale() === 'ru' ? 'ru' : 'en';
    const box = document.createElement('div');
    box.id = REFUSALS_ID;
    box.className = 'row';
    box.style.cssText = 'flex-direction:column;align-items:flex-start;gap:2px;font-size:13px';
    const title = document.createElement('b');
    title.textContent = lang === 'ru' ? '🚫 Не пустили в Хардкор (детский профиль):' : '🚫 Kept out of Hardcore (child profile):';
    box.append(title);
    const now = Date.now();
    for (const r of list) {
      const line = document.createElement('span');
      line.textContent = refusalLine(r, now, lang);
      box.append(line);
    }
    box.append(clearButton(box, lang)); // S-bf177b7
    host.append(box);
  };
  new MutationObserver(add).observe(panel, { childList: true, subtree: true });
  add();
}

/* ==== LIVEOPS ==== S-bf177b7: «🧹 Clear the list» under it — first tap arms for 3 s, second tap wipes this phone's
   list and the box goes away (it comes back only with a new refusal). */
export const REFUSALS_CLEAR_ID = 'tfRefusalsClear';
let clearArmedUntil = 0; // module-level: the panel re-renders, so a new button must remember the first tap
function clearButton(box: HTMLElement, lang: 'ru' | 'en'): HTMLButtonElement {
  const b = document.createElement('button');
  b.id = REFUSALS_CLEAR_ID;
  b.type = 'button';
  b.style.cssText = 'margin-top:4px;min-height:36px;padding:4px 12px;font-size:13px';
  const paint = () => {
    const armed = Date.now() < clearArmedUntil;
    if (armed) b.dataset.armed = '1';
    else delete b.dataset.armed;
    b.textContent = clearLabel(armed, lang);
  };
  paint();
  if (Date.now() < clearArmedUntil) window.setTimeout(paint, clearArmedUntil - Date.now() + 20);
  b.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (Date.now() < clearArmedUntil) {
      clearArmedUntil = 0;
      clearRefusals();
      box.remove();
      document.getElementById(REFUSALS_ID)?.remove();
      return;
    }
    clearArmedUntil = Date.now() + CLEAR_ARM_MS;
    paint();
    window.setTimeout(paint, CLEAR_ARM_MS + 20);
  });
  return b;
}
