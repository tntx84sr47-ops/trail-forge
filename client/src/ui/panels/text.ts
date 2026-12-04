/** Small helpers shared by the T-22/T-23 panels. Texts of these panels live next to the code (RU/EN pairs), not in the big i18n files. */
import { t, getLocale } from '../../i18n';
import type { Loc } from './q1-data.ts';

export const loc = (): Loc => (getLocale() === 'ru' ? 'ru' : 'en');
export const L = (ru: string, en: string): string => (loc() === 'ru' ? ru : en);
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Item or placeable name from i18n (`item.<id>`), falling back to the id. */
export function nameOf(id: string): string {
  for (const k of ['item.' + id, 'bld.' + id]) {
    const v = t(k);
    if (v !== k) return v;
  }
  return id.replace(/_/g, ' ');
}

let txN = 0;
/** Unique per tap; the server drops a repeated one, so a double tap or a replay moves things once. */
export function txId(activeId: string): string {
  txN += 1;
  return `${activeId}.${Date.now().toString(36)}.${txN}.${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function memberName(state: { activeId: string; players: Record<string, { char: string }> }, pid: string): string {
  if (pid === state.activeId) return L('Вы', 'You');
  const ch = state.players[pid]?.char;
  const key = ch ? `char.${ch}` : '';
  if (key && t(key) !== key) return ch === 'hero' ? `${L('Игрок', 'Player')} ${pid.slice(0, 4)}` : t(key);
  return pid;
}

let toastEl: HTMLElement | null = null;
let toastTimer = 0;
/** One-line toast owned by the T-22/T-23 panels (the hud toast only takes i18n keys). */
export function localToast(text: string, ms = 2600): void {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'pn-toast';
    toastEl.className = 'pn-toast';
    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = text;
  toastEl.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    if (toastEl) toastEl.hidden = true;
  }, ms);
}
