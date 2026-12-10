/**
 * LEAD G-8b — the Courier card and the per-route line of the Routes board (hooked into the pack list of e1-ui.ts by two LEAD lines).
 * Read-only views of shared/courier.ts + shared/caravan.ts; every number is computed there.
 */
import { courierInfo, routeRow } from '@shared/courier.ts';
import { caravanInfo } from '@shared/caravan.ts';
import { PACK_UNITS } from '@shared/market.ts';
import { getLocale, t } from '../i18n';
import type { Game as GameApi } from '@shared/types.ts';

const L = (ru: string, en: string): string => (getLocale() === 'ru' ? ru : en);
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const mins = (sec: number): string => (sec < 90 ? `${sec} ${L('с', 's')}` : `${Math.max(1, Math.round(sec / 60))} ${L('мин', 'min')}`);

let cssDone = false;
function ensureCss(): void {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const st = document.createElement('style');
  st.textContent = '.mk-courier{margin:4px 0;padding:6px 8px;border:1px solid rgba(255,255,255,.18);border-radius:8px;font-size:13px;line-height:1.3}.mk-courier small{display:block;opacity:.8;margin-top:2px}.mk-courier .mk-bar{display:block;height:5px;margin:3px 0;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden}.mk-courier .mk-bar i{display:block;height:100%;background:#e8c46a}.mk-nm small[data-courier-route]{display:block;opacity:.75}';
  document.head.appendChild(st);
}

/** "Courier: Messenger (rank 1) · 14 / 35 XP · 3 deliveries · cart slowdown -8 %". Empty string for a brand-new courier with nothing yet is still shown (it teaches the idea). */
export function courierCardHtml(game: GameApi): string {
  ensureCss();
  const i = courierInfo(game.state);
  const bar = i.next ? Math.round(((i.xp - i.from) / (i.next - i.from)) * 100) : 100;
  const next = i.next ? `${i.xp} / ${i.next} XP` : `${i.xp} XP · ${L('вершина', 'top')}`;
  const ease = i.ease > 0 ? ` · ${L('телега медленнее на', 'cart slowdown')} -${Math.round(i.ease * 100)}% ${L('меньше', 'less')}` : '';
  return `<div class="mk-courier" data-courier="${i.rank}"><b>${esc(t('courier.title.' + i.title))}</b> · ${L('ранг', 'rank')} ${i.rank} · ${next}<span class="mk-bar"><i style="width:${bar}%"></i></span><small>${i.deliveries} ${L('доставок', 'deliveries')} · ${i.metres} ${L('м пути', 'm of road')}${i.found ? ` · ${i.found} ${L('мест найдено', 'places found')}` : ''}${ease}</small></div>`;
}

/** The line under one pack route: road metres, time with the current load and weather, and the XP the trip teaches. */
export function routeSubHtml(game: GameApi, from: string, to: string): string {
  const ci = caravanInfo(game.state);
  const cart = ci.hauling;
  const r = routeRow(game.state, from, to, PACK_UNITS, cart ? ci.mul : 1, cart);
  if (!r.metres) return '';
  return `<small data-courier-route="${r.etaSec}">${r.metres} ${L('м', 'm')} · ~${mins(r.etaSec)}${cart ? ` (${Math.round(ci.mul * 100)}%)` : ''} · +${r.xp} ${L('опыта курьера', 'courier XP')}</small>`;
}
