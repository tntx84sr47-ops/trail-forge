/**
 * ITEMS I-A2 — LITE trade window inside the exchange sheet (book-ui.ts calls it through two hook lines).
 * A touch-only phone (COMBAT C-A2 deviceTier) sees one Buy and one Sell price per item, ×1 / ×10, big buttons, and why a side
 * is not possible. No depth, fills, limits or hub box: each tap is the FULL path (IOC bound to the quote + claim), so prices,
 * fees, caravans and villages are exactly the same (shared/lite-trade.ts). "Full exchange" switches to the FULL sheet on this
 * device (saved), and FULL has a "Simple" button back.
 */
import type { Game } from '@shared/types.ts';
import { BOOK_ITEMS, exchangeHubs, exchangeView, type BookItem } from '@shared/orderbook.ts';
import { gearTabBtn } from './items-gear-lots.ts'; // IQ4b
import { liteQuote, liteTradeCmds, type LiteSide } from '@shared/lite-trade.ts';
import { deviceTier } from '../../combat/device-tier';
import { gi } from '../gicon';
import { L, esc, localToast, nameOf, txId } from './text.ts';
import { exchangeWhy } from './items-exchange.ts';

const KEY = 'tf.uiTier';
type Tier = 'lite' | 'full';

/**
 * The UI tier: the player's saved choice, else the device tier (touch-only phone = LITE). A browser under automation
 * (navigator.webdriver: Playwright) without a saved choice is FULL, so the team's touch-emulated e2e keep testing the full
 * panels; LITE specs set localStorage 'tf.uiTier' = 'lite'.
 */
export function uiTier(): Tier {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'lite' || v === 'full') return v;
    if (typeof navigator !== 'undefined' && navigator.webdriver) return 'full';
  } catch {
    /* no storage */
  }
  return deviceTier();
}
export function setUiTier(t: Tier): void {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* no storage */
  }
  applyTierClass();
}

/** I-A2b: <html class="tf-lite"> on LITE, so ITEMS CSS can simplify the shared panels (craft list) without hot-file edits. */
export function applyTierClass(): void {
  if (typeof document === 'undefined') return;
  ensureCss();
  document.documentElement.classList.toggle('tf-lite', uiTier() === 'lite');
}

/**
 * IQ4a: the exchange window repaints its HTML when the book changes; keep the goods row's sideways scroll and the sheet's
 * scroll across a repaint (else the 10-good row jumps back to wood under the finger), and bring a newly picked good into view.
 */
export function keepBookScroll(sheet: HTMLElement): () => void {
  const row0 = sheet.querySelector<HTMLElement>('.tf-book-goods');
  const body0 = sheet.querySelector<HTMLElement>('.tf-book-scroll');
  const left = row0?.scrollLeft ?? 0;
  const top = body0?.scrollTop ?? 0;
  const pick0 = row0?.querySelector<HTMLElement>('button.on')?.dataset.id;
  return () => {
    const row = sheet.querySelector<HTMLElement>('.tf-book-goods');
    const body = sheet.querySelector<HTMLElement>('.tf-book-scroll');
    if (row && row !== row0) row.scrollLeft = left;
    if (body && body !== body0) body.scrollTop = top;
    const on = row?.querySelector<HTMLElement>('button.on');
    if (row && on && on.dataset.id !== pick0) {
      const r = row.getBoundingClientRect();
      const b = on.getBoundingClientRect();
      if (b.left < r.left || b.right > r.right) row.scrollLeft += b.left + b.width / 2 - (r.left + r.width / 2);
    }
  };
}

let qty = 1;

const CSS = `
.tf-lt-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 6px 0; }
.tf-lt-card { border-radius: 12px; padding: 10px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.14); display: flex; flex-direction: column; gap: 6px; }
.tf-lt-card h4 { margin: 0 !important; font: 700 15px Outfit, system-ui, sans-serif; color: #e8f0ff !important; }
.tf-lt-px { font: 800 22px Outfit, system-ui, sans-serif; color: #ffe2a0; }
.tf-lt-px small { font-size: 13px; font-weight: 600; color: #cfd8e6; }
.tf-lt-go { min-height: 52px; border-radius: 12px; border: 1px solid rgba(255,255,255,.25); font: 800 17px Outfit, system-ui, sans-serif; color: #fff; touch-action: manipulation; }
.tf-lt-go.buy { background: #2f6b3f; } .tf-lt-go.sell { background: #7a3434; }
.tf-lt-go:disabled { opacity: .45; }
.tf-lt-why { margin: 0; font-size: 13px; color: #ffcf9a; }
.tf-lt-mode { min-height: 40px; padding: 4px 12px; border-radius: 8px; border: 1px solid #7aa7e6; background: #243a5a; color: #e8f0ff; font: 700 13px Outfit, system-ui, sans-serif; }
/* I-A2b LITE craft list: only "All" and "Can make" tabs, no locked recipes, no recipe map */
html.tf-lite .craft-sheet .cs-tab:not([data-ctab="all"]):not([data-ctab="can"]) { display: none; }
html.tf-lite .craft-sheet .cs-tile.locked:not(.sel) { display: none; }
html.tf-lite .craft-sheet .cs-map { display: none; }
/* IQ4a: 10 exchange goods — one swipeable row instead of three wrapped rows (full and LITE exchange) */
.tf-book-row.tf-book-goods { flex-wrap: nowrap; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.tf-book-row.tf-book-goods::-webkit-scrollbar { display: none; }
.tf-book-row.tf-book-goods button { flex: 0 0 auto; white-space: nowrap; }
@media (max-height: 480px) { .tf-lt-go { min-height: 44px; font-size: 15px; } .tf-lt-px { font-size: 19px; } .tf-lt-card { padding: 8px; gap: 4px; } }
`;
function ensureCss(): void {
  if (document.getElementById('tf-lt-css')) return;
  const st = document.createElement('style');
  st.id = 'tf-lt-css';
  st.textContent = CSS;
  document.head.append(st);
}

function whyText(g: Game, hub: string, item: BookItem, s: LiteSide): string {
  switch (s.why) {
    case 'coins':
      return L('Не хватает монет', 'Not enough coins');
    case 'goods':
      return L(`В сумке нет: ${nameOf(item)}`, `No ${nameOf(item)} in the bag`);
    case 'far':
      return L('Подойдите к рынку деревни', 'Walk to the village market');
    default:
      return exchangeWhy(exchangeView(g.state, g.state.activeId, hub, item), s.side);
  }
}

function card(g: Game, hub: string, item: BookItem, s: LiteSide): string {
  const buy = s.side === 'buy';
  const title = buy ? L(`Купить ${nameOf(item)}`, `Buy ${nameOf(item)}`) : L(`Продать ${nameOf(item)}`, `Sell ${nameOf(item)}`);
  const price = s.filled
    ? `<div class="tf-lt-px">${s.unit} <small>${L('монет за 1', 'coins each')}</small></div>`
    : `<div class="tf-lt-px">—</div>`;
  const label = s.filled
    ? buy
      ? L(`Купить ×${s.filled} за ${s.total}`, `Buy ×${s.filled} for ${s.total}`)
      : L(`Продать ×${s.filled} за ${s.total}`, `Sell ×${s.filled} for ${s.total}`)
    : buy
      ? L('Купить', 'Buy')
      : L('Продать', 'Sell');
  return `<div class="tf-lt-card" data-lt-side="${s.side}">
    <h4>${gi(item)} ${esc(title)}</h4>
    ${price}
    <button type="button" class="tf-lt-go ${s.side}" data-bk="lite" data-op="${s.side}" ${s.ok ? '' : 'disabled'}>${esc(label)}</button>
    ${s.ok ? '' : `<p class="tf-lt-why" data-why>${esc(whyText(g, hub, item, s))}</p>`}
  </div>`;
}

/** The LITE sheet body (same .tf-book frame, hub / item tabs and ✕ reuse book-ui's data-bk handlers). */
export function liteSheetHtml(g: Game, hub: string, item: BookItem): string {
  ensureCss();
  const lq = liteQuote(g.state, g.state.activeId, hub, item, qty);
  const v0 = exchangeView(g.state, g.state.activeId, hub, item);
  const hubName = v0.hub.name ? L(v0.hub.name.ru, v0.hub.name.en) : hub;
  const hubs = exchangeHubs(g.state)
    .map((h) => {
      const n = exchangeView(g.state, g.state.activeId, h, item).hub.name;
      return `<button type="button" class="${h === hub ? 'on' : ''}" data-bk="hub" data-id="${esc(h)}">${esc(n ? L(n.ru, n.en) : h)}</button>`;
    })
    .join('');
  return `
    <div class="tf-book-head" data-lite>
      <h3>🛒 ${L('Торговля', 'Trade')}</h3>
      <span class="${lq.near ? 'ok' : 'bad'}">${esc(hubName)}</span>
      <button type="button" class="tf-book-x" data-bk="x" aria-label="${L('Закрыть', 'Close')}">✕</button>
    </div>
    <div class="tf-book-scroll">
      <div class="tf-book-row">${hubs}</div>
      <div class="tf-book-row tf-book-goods">${BOOK_ITEMS.map(
        (id) => `<button type="button" class="${id === item ? 'on' : ''}" data-bk="item" data-id="${id}">${gi(id)} ${esc(nameOf(id))}</button>`,
      ).join('')}${gearTabBtn(item)}</div>
      <div class="tf-book-row">
        ${[1, 10].map((n) => `<button type="button" class="${qty === n ? 'on' : ''}" data-bk="lite" data-op="qty" data-n="${n}">×${n}</button>`).join('')}
        <span>${L('в сумке', 'bag')} ${lq.have} · ${L('монет', 'coins')} ${lq.coins}</span>
      </div>
      <div class="tf-lt-cards">${card(g, hub, item, lq.buy)}${card(g, hub, item, lq.sell)}</div>
      <div class="tf-book-row"><button type="button" class="tf-lt-mode" data-bk="lite" data-op="full">${L('Полная биржа ▸', 'Full exchange ▸')}</button></div>
    </div>`;
}

/** A tap on a data-bk="lite" control. Returns true when the sheet should re-render. */
export function liteClick(g: Game, hub: string, item: BookItem, el: HTMLElement): void {
  const op = el.dataset.op;
  if (op === 'qty') qty = Math.max(1, Math.min(10, Number(el.dataset.n) || 1));
  else if (op === 'full') setUiTier('full');
  else if (op === 'simple') setUiTier('lite');
  else if (op === 'buy' || op === 'sell') {
    const cmds = liteTradeCmds(g.state, g.state.activeId, hub, item, op, qty, () => txId(g.state.activeId));
    if (!cmds) return localToast(exchangeWhy(exchangeView(g.state, g.state.activeId, hub, item), op));
    const ok = g.command(cmds[0]);
    if (!ok) return localToast(L('Цена изменилась — посмотрите ещё раз', 'The price changed — have another look'));
    g.command(cmds[1]);
  }
}

/** The FULL sheet's way back to the simple window (one button in book-ui's header). */
export function liteBackBtn(): string {
  return `<button type="button" class="tf-lt-mode" data-bk="lite" data-op="simple">${L('Просто', 'Simple')}</button>`;
}

applyTierClass(); // I-A2b: set once when the exchange panel module loads (startup)
