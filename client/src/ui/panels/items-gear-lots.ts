/**
 * ITEMS IQ4b — the "Gear" tab of the exchange window (full and LITE): unique items (tools, gear) sold as lots — one exact
 * item at a fixed price at a hub (shared/orderbook-lots.ts). Buy from anywhere; the item waits in your gear box at that
 * hub. Sell from the bag at the hub with a price (suggested from the catalog price × grade). Rendering only — the server
 * decides; every tap carries a txId.
 */
import type { Game } from '@shared/types.ts';
import { BOOK_ITEMS, exchangeHubs, exchangeView } from '@shared/orderbook.ts';
import { lotsView } from '@shared/orderbook-lots.ts';
import { itemPrice } from '@shared/economy.ts';
import { isDurable, itemMax } from '@shared/repair.ts';
import { ITEMS } from '@shared/data.ts';
import { gi } from '../gicon';
import { L, esc, nameOf, txId } from './text.ts';
import { gradeChip, gradeName } from './items-art.ts';
import { makerHtml } from './items-maker.ts';

export const GEAR = 'gear';
/** IQ4c: every unique-able item (tools, clothes, saddles) — the "Want to buy" picker. */
const WANTABLE = Object.keys(ITEMS).filter((id) => isDurable(id));
let want = { item: WANTABLE[0] ?? 'axe', minG: 0, price: 0 };

const CSS = `
.tf-gear-list { list-style: none; margin: 0 0 6px; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.tf-gear-list li { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 8px; border-radius: 8px; background: rgba(255,255,255,.05); font-size: 13px; }
.tf-gear-list li .nm { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tf-gear-list li .cond { color: #b8c4d6; font-size: 12px; white-space: nowrap; }
.tf-gear-list li .px { font-weight: 700; color: #ffe08a; white-space: nowrap; }
.tf-gear-list li button { flex: none; min-height: 40px; min-width: 76px; padding: 4px 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,.25); background: #2b4a33; color: #eef3ea; font: 700 13px Outfit, system-ui, sans-serif; }
.tf-gear-list li button.cancel { background: #4a2b2b; }
.tf-gear-list li button:disabled { opacity: .45; }
.tf-gear-list li input { width: 64px; min-height: 36px; border-radius: 6px; border: 1px solid rgba(255,255,255,.25); background: #10161f; color: #fff; font-size: 14px; text-align: right; }
.tf-gear-h { margin: 6px 0 4px; font: 600 14px Outfit, system-ui, sans-serif; color: #cfe0ff; }
.tf-gear-note { margin: 0 0 6px; font-size: 12px; color: #b8c4d6; }
.tf-gear-want { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 6px; }
.tf-gear-want select, .tf-gear-want input { min-height: 40px; border-radius: 6px; border: 1px solid rgba(255,255,255,.25); background: #10161f; color: #fff; font-size: 14px; padding: 0 6px; }
.tf-gear-want input { width: 72px; text-align: right; }
.tf-gear-want button { min-height: 40px; padding: 4px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,.25); background: #24405e; color: #eef3ea; font: 700 13px Outfit, system-ui, sans-serif; }
.tf-gear-want button.star { min-width: 44px; font-size: 18px; background: #2a2f3a; }
.tf-gear-want button.star.on { color: #ffd34d; border-color: #ffd34d; }
.tf-gear-list li .star { color: #ffd34d; }
.tf-gear-list li .nm small { display: block; font-size: 11px; color: #b8c4d6; overflow: hidden; text-overflow: ellipsis; } /* I-H15 maker / bought-in line */
`;
function ensureCss(): void {
  if (typeof document === 'undefined' || document.getElementById('tf-gear-css')) return;
  const st = document.createElement('style');
  st.id = 'tf-gear-css';
  st.textContent = CSS;
  document.head.append(st);
}

/** The "⚔ Gear" button that ends the goods row (full and LITE). */
export const gearTabBtn = (item: string): string =>
  `<button type="button" class="${item === GEAR ? 'on' : ''}" data-bk="item" data-id="${GEAR}">⚔ ${L('Снаряжение', 'Gear')}</button>`;

/** Suggested list price: catalog price × (1 + ½ per grade step), at least 1 coin. */
export const suggestPrice = (id: string, g: number): number => Math.max(1, Math.round(itemPrice(id) * (1 + 0.5 * g)));

const cond = (id: string, g: number, dur: number | undefined): string => {
  if (dur === undefined) return '';
  const max = itemMax(id, g as never);
  return `${Math.round((100 * Math.max(0, dur)) / Math.max(1, max))} %`;
};

export function gearSheetHtml(g: Game, hub: string, headExtra: string): string {
  ensureCss();
  const s = g.state;
  const v = lotsView(s, s.activeId, hub);
  const hubs = exchangeHubs(s);
  const hv = exchangeView(s, s.activeId, hub, 'wood').hub;
  const hubName = hv.name ? L(hv.name.ru, hv.name.en) : hub;
  const near = hv.near;
  const lots = v.lots
    .map(
      (l) => `<li data-lot="${esc(l.id)}">${gi(l.item)}<span class="nm">${v.watch.includes(l.item) ? '<b class="star">★</b> ' : ''}${esc(nameOf(l.item))}${l.by ? makerHtml(s, { id: l.item, qty: 1, by: l.by } as never) : ''}</span>${gradeChip({ id: l.item, g: l.g, dur: l.dur })}
        <span class="cond">${cond(l.item, l.g, l.dur)}</span><span class="px">${l.price}🪙</span>
        ${
          l.mine
            ? `<button type="button" class="cancel" data-bk="gearcancel" data-id="${esc(l.id)}">${L('Снять', 'Cancel')}</button>`
            : `<button type="button" data-bk="gearbuy" data-id="${esc(l.id)}" ${s.coins < l.price + l.fee ? 'disabled' : ''}>${L('Купить', 'Buy')} ${l.price + l.fee}</button>`
        }</li>`,
    )
    .join('');
  const sell = v.listable
    .map(
      (r) => `<li data-uid="${esc(r.uid)}">${gi(r.item)}<span class="nm">${esc(nameOf(r.item))}</span>${gradeChip({ id: r.item, g: r.g, dur: r.dur })}
        <span class="cond">${cond(r.item, r.g, r.dur)}</span>
        <input type="number" inputmode="numeric" min="1" max="9999" value="${suggestPrice(r.item, r.g)}" data-gear-price="${esc(r.uid)}" aria-label="${L('Цена', 'Price')}">
        <button type="button" data-bk="gearlist" data-uid="${esc(r.uid)}" ${near ? '' : 'disabled'}>${L('Выставить', 'List')}</button></li>`,
    )
    .join('');
  if (!want.price) want.price = suggestPrice(want.item, want.minG);
  const starOn = v.watch.includes(want.item);
  const wantHtml = `<div class="tf-gear-want">
      <select data-gear-want="item" aria-label="${L('Предмет', 'Item')}">${WANTABLE.map((id) => `<option value="${id}" ${id === want.item ? 'selected' : ''}>${esc(nameOf(id))}</option>`).join('')}</select>
      <select data-gear-want="g" aria-label="${L('Грейд не ниже', 'Grade at least')}">${[0, 1, 2, 3, 4].map((gr) => `<option value="${gr}" ${gr === want.minG ? 'selected' : ''}>≥ ${esc(gradeName(gr))}</option>`).join('')}</select>
      <input type="number" inputmode="numeric" min="1" max="9999" value="${want.price}" data-gear-want="price" aria-label="${L('Цена не выше', 'Price at most')}">
      <button type="button" data-bk="gearreq">${L('Хочу купить', 'Ask to buy')}</button>
      <button type="button" class="star ${starOn ? 'on' : ''}" data-bk="gearwatch" aria-pressed="${starOn}" aria-label="${L('Следить', 'Watch')}">${starOn ? '★' : '☆'}</button>
    </div>`;
  const reqs = v.reqs
    .map(
      (r) => `<li data-req="${esc(r.id)}">${gi(r.item)}<span class="nm">${esc(nameOf(r.item))}</span><span class="cond">≥ ${esc(gradeName(r.minG))}</span><span class="px">≤ ${r.price}🪙</span>
        ${r.mine ? `<button type="button" class="cancel" data-bk="gearreqcancel" data-id="${esc(r.id)}">${L('Снять', 'Cancel')}</button>` : ''}</li>`,
    )
    .join('');
  const box = v.box.map((r) => `<li>${gi(r.item)}<span class="nm">${esc(nameOf(r.item))}</span>${gradeChip({ id: r.item, g: r.g, dur: r.dur })}<span class="cond">${cond(r.item, r.g, r.dur)}</span></li>`).join('');
  const recent = v.recent.map((f) => `<li>${gi(f.item)}<span class="nm">${esc(nameOf(f.item))}</span>${gradeChip({ id: f.item, g: f.g })}<span class="px">${f.price}🪙</span></li>`).join('');
  return `
    <div class="tf-book-head">
      <h3>⚔ ${L('Снаряжение', 'Gear')}</h3>
      <span class="${near ? 'ok' : 'bad'}">${near ? L('на хабе', 'at hub') : L('далеко', 'far')} · ${esc(hubName)}</span>
      ${headExtra}
      <button type="button" class="tf-book-x" data-bk="x" aria-label="${L('Закрыть', 'Close')}">✕</button>
    </div>
    <div class="tf-book-scroll">
      <div class="tf-book-row">${hubs
        .map((h) => {
          const n = exchangeView(s, s.activeId, h, 'wood').hub.name;
          return `<button type="button" class="${h === hub ? 'on' : ''}" data-bk="hub" data-id="${esc(h)}">${esc(n ? L(n.ru, n.en) : h)}</button>`;
        })
        .join('')}</div>
      <div class="tf-book-row tf-book-goods">${BOOK_ITEMS.map((id) => `<button type="button" data-bk="item" data-id="${id}">${gi(id)} ${esc(nameOf(id))}</button>`).join('')}${gearTabBtn(GEAR)}</div>
      <p class="tf-gear-note">${L('Купить можно откуда угодно — вещь ждёт вас в этом хабе. Монет', 'Buy from anywhere — the item waits for you at this hub. Coins')}: ${s.coins}</p>
      <h4 class="tf-gear-h">${L('В продаже здесь', 'On sale here')}</h4>
      <ul class="tf-gear-list" data-gear="lots">${lots || `<li class="tf-book-muted">${L('Лотов пока нет', 'No lots yet')}</li>`}</ul>
      ${
        box
          ? `<h4 class="tf-gear-h">${L('Ваши вещи в этом хабе', 'Your gear at this hub')}</h4><ul class="tf-gear-list" data-gear="box">${box}</ul>
             <div class="tf-book-row"><button type="button" data-bk="gearclaim" ${near ? '' : 'disabled'}>${L('Забрать в сумку', 'Take to bag')}</button>${near ? '' : `<span>${L('нужно прийти в хаб', 'come to the hub')}</span>`}</div>`
          : ''
      }
      <h4 class="tf-gear-h">${L('Хочу купить', 'Want to buy')}</h4>
      ${wantHtml}
      <p class="tf-gear-note">${L('Монеты держатся, пока не найдётся подходящий лот; ★ — сообщим, когда такую вещь выставят.', 'Coins are held until a matching lot appears; ★ — we tell you when one is listed.')}</p>
      ${reqs ? `<ul class="tf-gear-list" data-gear="reqs">${reqs}</ul>` : ''}
      <h4 class="tf-gear-h">${L('Продать из сумки', 'Sell from your bag')}</h4>
      <ul class="tf-gear-list" data-gear="sell">${sell || `<li class="tf-book-muted">${L('Нет инструментов и снаряжения в сумке', 'No tools or gear in your bag')}</li>`}</ul>
      ${recent ? `<h4 class="tf-gear-h">${L('Недавние продажи', 'Recent sales')}</h4><ul class="tf-gear-list" data-gear="recent">${recent}</ul>` : ''}
    </div>`;
}

/** IQ4c: the "Want to buy" picker changed (input / change events). True when the window must repaint (new item or grade). */
export function gearChange(el: HTMLElement): boolean {
  const k = el.dataset?.gearWant;
  if (!k) return false;
  const val = (el as HTMLInputElement).value;
  if (k === 'price') {
    want.price = Math.max(1, Math.min(9999, Math.round(Number(val) || 1)));
    return false;
  }
  if (k === 'item') want = { item: val, minG: want.minG, price: suggestPrice(val, want.minG) };
  else want = { ...want, minG: Math.max(0, Math.min(4, Number(val) || 0)), price: suggestPrice(want.item, Math.max(0, Math.min(4, Number(val) || 0))) };
  return true;
}

/** Taps inside the Gear tab. Returns true when it handled the tap. */
export function gearClick(g: Game, hub: string, el: HTMLElement, sheet: HTMLElement): boolean {
  const act = el.dataset.bk;
  const tx = txId(g.state.activeId);
  if (act === 'gearbuy') return (g.command({ type: 'lotBuy', id: el.dataset.id, txId: tx } as never), true);
  if (act === 'gearcancel') return (g.command({ type: 'lotCancel', id: el.dataset.id, txId: tx } as never), true);
  const pick = (k: string): string | undefined => (sheet.querySelector(`[data-gear-want="${k}"]`) as HTMLInputElement | null)?.value;
  if (act === 'gearreq' || act === 'gearwatch') {
    const item = pick('item') ?? want.item;
    want = { item, minG: Math.max(0, Math.min(4, Number(pick('g')) || 0)), price: Math.max(1, Math.min(9999, Math.round(Number(pick('price')) || 1))) };
    if (act === 'gearwatch') {
      const on = !lotsView(g.state, g.state.activeId, hub).watch.includes(item);
      g.command({ type: 'lotWatch', item, on } as never);
    } else g.command({ type: 'lotReq', villageId: hub, item, minG: want.minG, price: want.price, txId: tx } as never);
    return true;
  }
  if (act === 'gearreqcancel') return (g.command({ type: 'lotReqCancel', id: el.dataset.id, txId: tx } as never), true);
  if (act === 'gearclaim') return (g.command({ type: 'lotClaim', villageId: hub, txId: tx } as never), true);
  if (act === 'gearlist') {
    const uid = el.dataset.uid!;
    const inp = Array.from(sheet.querySelectorAll<HTMLInputElement>('input[data-gear-price]')).find((x) => x.dataset.gearPrice === uid);
    const price = Math.max(1, Math.min(9999, Math.round(Number(inp?.value) || 0)));
    g.command({ type: 'lotList', villageId: hub, uid, price, txId: tx } as never);
    return true;
  }
  return false;
}
