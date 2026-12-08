/**
 * G09/G10/G15: live Trail Exchange panel on ITEMS exchangeView (E06) + BookCommand.
 * Near a hub: depth, quote, IOC Buy/Sell via orderFromQuote, cancel open orders, claim hub box.
 * G15: badge «деревня» on depth levels and fills that come from npc:<village> (E07).
 * No client price authority — quotes come only from exchangeView.
 */
import type { Game, GameState } from '@shared/types.ts';
import {
  BOOK_ITEMS,
  type BookItem,
  type Side,
  NPC_PREFIX,
  exchangeHubs,
  exchangeView,
  npcMetrics,
  orderFromQuote,
} from '@shared/orderbook.ts';
import { gi } from '../gicon';
import { L, esc, localToast, nameOf, txId } from './text.ts';
import { exchangeWhy } from './items-exchange.ts'; // ITEMS I-A1
import { keepBookScroll, liteBackBtn, liteClick, liteSheetHtml, uiTier } from './items-lite-trade.ts'; // ITEMS I-A2 LITE window
import { GEAR, gearChange, gearClick, gearSheetHtml, gearTabBtn } from './items-gear-lots.ts'; // ITEMS IQ4b gear lots

export interface BookUi {
  update(game: Game): void;
}

const money = (coins: number): string => (Number.isInteger(coins) ? String(coins) : coins.toFixed(2)); // ITEMS I-A1: book prices are whole coins (was ÷100: wood at 4 showed 0.04)

/** Qty at a depth price that belongs to the hub village NPC account (replicated book; display only). */
function npcQtyAt(state: GameState, hub: string, item: BookItem, side: Side, price: number): number {
  const orders = (state.market as { book?: { orders?: Array<{ v: string; item: string; side: Side; price: number; qty: number; pid: string }> } } | undefined)?.book
    ?.orders;
  if (!orders) return 0;
  let n = 0;
  for (const o of orders) {
    if (o.v === hub && o.item === item && o.side === side && o.price === price && o.qty > 0 && o.pid.startsWith(NPC_PREFIX)) n += o.qty;
  }
  return n;
}

function levelLine(
  state: GameState,
  hub: string,
  item: BookItem,
  side: Side,
  l: { price: number; qty: number },
  cls: string,
): string {
  const npc = npcQtyAt(state, hub, item, side, l.price);
  const badge =
    npc > 0
      ? `<em class="tf-book-npc" title="${L('Заявка деревни', 'Village order')}">${L('деревня', 'village')}${npc < l.qty ? ` ${npc}` : ''}</em>`
      : '';
  return `<li class="${cls}${npc > 0 ? ' npc' : ''}"><span>${money(l.price)}</span><b>${l.qty}${badge}</b></li>`;
}

export function mountBookUi(root: HTMLElement, getGame: () => Game): BookUi {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-book-chip';
  chip.className = 'tf-book-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-book';
  sheet.className = 'tf-book';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let open = false;
  let hub = '';
  let item: BookItem = 'wood';
  let side: Side = 'buy';
  let qty = 10;
  let sig = '';
  let goodsSeen = ''; // GROK: item whose chip was last brought into view ('' = panel just opened)
  let lastQuoteLimit: number | null = null;

  const close = () => {
    open = false;
    sheet.hidden = true;
    sig = '';
    goodsSeen = '';
  };

  chip.addEventListener('click', () => {
    const g = getGame();
    const hubs = exchangeHubs(g.state);
    hub = hubs.find((h) => exchangeView(g.state, g.state.activeId, h, item).hub.near) ?? hubs[0] ?? '';
    if (!hub) return;
    open = true;
    sheet.hidden = false;
    sig = '';
    render(g);
  });

  for (const t of ['input', 'change']) sheet.addEventListener(t, (ev) => gearChange(ev.target as HTMLElement) && ((sig = ''), render(getGame()))); // ITEMS IQ4c
  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-bk]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const act = el.dataset.bk!;
    if (act === 'x') return close();
    if (act.startsWith('gear')) return (gearClick(g, hub, el, sheet), (sig = ''), render(g)); // ITEMS IQ4b
    if (act === 'lite') return (liteClick(g, hub, item, el), (sig = ''), render(g)); // ITEMS I-A2
    if (act === 'hub') {
      hub = el.dataset.id || hub;
      sig = '';
      return render(g);
    }
    if (act === 'item') {
      item = (el.dataset.id as BookItem) || item;
      sig = '';
      return render(g);
    }
    if (act === 'side') {
      side = el.dataset.side === 'sell' ? 'sell' : 'buy';
      sig = '';
      return render(g);
    }
    if (act === 'qty') {
      qty = Math.max(1, Math.min(200, Number(el.dataset.n) || qty));
      sig = '';
      return render(g);
    }
    if (act === 'buy' || act === 'sell') {
      side = act;
      const view = exchangeView(g.state, g.state.activeId, hub, item, { side, qty });
      const q = view.quote;
      if (!q || q.noLiquidity || q.filled <= 0) {
        localToast(exchangeWhy(view, side)); // ITEMS I-A1: say why (was a bare 'No liquidity at this quote')
        sig = '';
        return render(g);
      }
      // IOC limit that covers the quoted fill (prices are hundredths).
      const asks = view.depth.asks.map((l) => l.price);
      const bids = view.depth.bids.map((l) => l.price);
      const lim =
        side === 'buy'
          ? Math.max(q.best ?? 1, Math.ceil(q.gross / Math.max(1, q.filled)) + 1, ...(asks.length ? asks : [1]))
          : Math.max(1, Math.min(q.best ?? 1, Math.floor(q.gross / Math.max(1, q.filled)) || 1, ...(bids.length ? bids : [1])));
      lastQuoteLimit = lim;
      const cmd = orderFromQuote(view, lim, txId(g.state.activeId));
      if (!cmd) {
        localToast(L('Котировка устарела', 'Quote went stale'));
        sig = '';
        return render(g);
      }
      const ok = g.command(cmd);
      if (!ok) localToast(L('Ордер отклонён', 'Order rejected'));
      sig = '';
      return render(g);
    }
    if (act === 'limit') {
      // Resting limit at ±1 tick from top of book (or last quote), not IOC — G10 place path.
      const view = exchangeView(g.state, g.state.activeId, hub, item, { side, qty });
      const top = side === 'buy' ? view.depth.bids[0]?.price ?? view.depth.asks[0]?.price : view.depth.asks[0]?.price ?? view.depth.bids[0]?.price;
      const px = Math.max(1, (top ?? lastQuoteLimit ?? 100) + (side === 'buy' ? -1 : 1));
      if (side === 'sell' && view.me.have < qty) {
        localToast(L('Не хватает товара', 'Not enough goods'));
        return;
      }
      const ok = g.command({
        type: 'orderPlace',
        villageId: hub,
        side,
        item,
        qty,
        price: px,
        txId: txId(g.state.activeId),
      });
      if (!ok) localToast(L('Лимит отклонён', 'Limit order rejected'));
      sig = '';
      return render(g);
    }
    if (act === 'cancel') {
      g.command({ type: 'orderCancel', id: el.dataset.id!, txId: txId(g.state.activeId) });
      sig = '';
      return render(g);
    }
    if (act === 'claim') {
      g.command({ type: 'orderClaim', villageId: hub, txId: txId(g.state.activeId) });
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    const keep = keepBookScroll(sheet); // ITEMS IQ4a: the goods row keeps its sideways scroll across repaints
    paint(g);
    keep();
    const row = sheet.querySelector<HTMLElement>('.tf-book-goods');
    if (row) {
      const on = row.querySelector<HTMLElement>('.on');
      if (on && goodsSeen !== item) {
        goodsSeen = item; // only on item change / first open, never on live price repaints
        const r = row.getBoundingClientRect();
        const c = on.getBoundingClientRect();
        if (c.left < r.left) row.scrollLeft += c.left - r.left - 8;
        else if (c.right > r.right) row.scrollLeft += c.right - r.right + 12;
      }
      goodsFade(row);
    }
  }
  window.addEventListener('resize', () => {
    const row = sheet.querySelector<HTMLElement>('.tf-book-goods');
    if (row) goodsFade(row);
  });
  function goodsFade(row: HTMLElement): void {
    row.classList.toggle('end', row.scrollLeft + row.clientWidth >= row.scrollWidth - 2);
  }
  sheet.addEventListener(
    'scroll',
    (ev) => {
      const t = ev.target as HTMLElement;
      if (t && t.classList && t.classList.contains('tf-book-goods')) goodsFade(t);
    },
    true,
  );
  function paint(g: Game): void {
    if (!open || !hub) return;
    const hubs = exchangeHubs(g.state);
    if (!hubs.includes(hub)) {
      hub = hubs[0] ?? '';
      if (!hub) return close();
    }
    if (item === GEAR) {
      // ITEMS IQ4b: the Gear tab (unique items as lots); typed prices survive a repaint
      const html = gearSheetHtml(g, hub, liteBackBtn());
      if (html === sig) return;
      const typed = Array.from(sheet.querySelectorAll<HTMLInputElement>('input[data-gear-price]')).map((x) => [x.dataset.gearPrice, x.value] as const);
      sig = html;
      sheet.innerHTML = html;
      for (const [u, val] of typed) sheet.querySelectorAll<HTMLInputElement>('input[data-gear-price]').forEach((x) => x.dataset.gearPrice === u && (x.value = val));
      return;
    }
    const view = exchangeView(g.state, g.state.activeId, hub, item, { side, qty });
    if (!view.hub.isHub) {
      // still show, but note
    }
    const npcSig = (g.state.market as { book?: { orders?: Array<{ pid: string; qty: number; price: number; side: Side; item: string; v: string }> } } | undefined)?.book
      ?.orders?.filter((o) => o.v === hub && o.item === item && o.pid.startsWith(NPC_PREFIX))
      .map((o) => `${o.side}:${o.price}:${o.qty}`)
      .join('|');
    const next = JSON.stringify({
      hub,
      item,
      side,
      qty,
      rev: view.rev,
      depth: view.depth,
      me: view.me,
      quote: view.quote,
      last: view.last.slice(0, 5),
      near: view.hub.near,
      npcSig,
    });
    const lite = uiTier() === 'lite'; // ITEMS I-A2: touch-only phone (or saved choice) gets the simple window
    if (next + lite === sig) return;
    sig = next + lite;
    if (lite) return void (sheet.innerHTML = liteSheetHtml(g, hub, item)); // ITEMS I-A2

    const asks = view.depth.asks.slice(0, 5).map((l) => levelLine(g.state, hub, item, 'sell', l, 'ask')).join('');
    const bids = view.depth.bids.slice(0, 5).map((l) => levelLine(g.state, hub, item, 'buy', l, 'bid')).join('');
    const plan = npcMetrics(g.state).find((m) => m.v === hub && m.item === item);
    const villageNote = !plan
      ? ''
      : plan.buyQty > 0
        ? `<p class="tf-book-npc-note" data-npc-plan="buy">${L('Деревня покупает', 'Village is buying')} ${gi(item)} · ≤${plan.buyQty} · ${L('цель запаса', 'stock target')} ${plan.target}</p>`
        : plan.sellQty > 0
          ? `<p class="tf-book-npc-note" data-npc-plan="sell">${L('Деревня продаёт', 'Village is selling')} ${gi(item)} · ≤${plan.sellQty}</p>`
          : `<p class="tf-book-muted" data-npc-plan="flat">${L('Деревня на цели по запасу', 'Village stock on target')}</p>`;
    const q = view.quote;
    const qLine = !q
      ? ''
      : q.noLiquidity || q.filled <= 0
        ? `<p class="tf-book-note" data-why>${esc(exchangeWhy(view, q.side))}</p>` // ITEMS I-A1
        : `<p class="tf-book-quote" data-quote="${q.side}">${q.side === 'buy' ? L('Купить', 'Buy') : L('Продать', 'Sell')}
            ${q.filled}/${q.qty} · VWAP ${money(q.vwap)} · ${L('к оплате', 'net')} ${money(q.net)}
            ${q.slippage ? ` · slip ${q.slippage.toFixed?.(1) ?? q.slippage}` : ''}</p>`;

    const orders =
      view.me.orders.length === 0
        ? `<p class="tf-book-muted">${L('Своих ордеров нет', 'No open orders')}</p>`
        : view.me.orders
            .map(
              (o) => `<div class="tf-book-ord" data-oid="${esc(o.id)}">
                <span>${o.side === 'buy' ? '▲' : '▼'} ${esc(nameOf(o.item))} ${money(o.price)} · ${o.filled}/${o.q0}</span>
                <button type="button" data-bk="cancel" data-id="${esc(o.id)}">${L('Снять', 'Cancel')}</button>
              </div>`,
            )
            .join('');

    const boxN = Object.values(view.me.box).reduce((a, n) => a + n, 0);
    const box = Object.entries(view.me.box)
      .map(([id, n]) => `${gi(id)} ${esc(nameOf(id))} ×${n}`)
      .join(' · ');
    const hubName = view.hub.name ? L(view.hub.name.ru, view.hub.name.en) : hub;
    const far = !view.hub.near;

    sheet.innerHTML = `
      <div class="tf-book-head">
        <h3>📈 ${L('Биржа', 'Exchange')}</h3>
        <span class="${far ? 'bad' : 'ok'}">${far ? L('далеко', 'far') : L('на хабе', 'at hub')} · ${esc(hubName)}</span>
        ${liteBackBtn()}<!-- ITEMS I-A2 -->
        <button type="button" class="tf-book-x" data-items-storage="1" aria-label="${L('Мои склады', 'My storage')}">📦</button><!-- ITEMS IP2 -->
        <button type="button" class="tf-book-x" data-bk="x" aria-label="close">✕</button>
      </div>
      <div class="tf-book-scroll">
        <div class="tf-book-row">${hubs
          .map((h) => {
            const n = exchangeView(g.state, g.state.activeId, h, item).hub.name;
            const label = n ? L(n.ru, n.en) : h;
            return `<button type="button" class="${h === hub ? 'on' : ''}" data-bk="hub" data-id="${esc(h)}">${esc(label)}</button>`;
          })
          .join('')}</div>
        <div class="tf-book-row tf-book-goods">${BOOK_ITEMS.map(
          (id) => `<button type="button" class="${id === item ? 'on' : ''}" data-bk="item" data-id="${id}">${gi(id)} ${esc(nameOf(id))}</button>`,
        ).join('')}${gearTabBtn(item)}</div>
        ${villageNote}
        <div class="tf-book-depth">
          <ul class="asks">${asks || `<li class="tf-book-muted">${L('нет асков', 'no asks')}</li>`}</ul>
          <ul class="bids">${bids || `<li class="tf-book-muted">${L('нет бидов', 'no bids')}</li>`}</ul>
        </div>
        <ul class="tf-book-fills">${view.last
          .slice(0, 6)
          .map((f) => {
            const fill = ((g.state.market as { book?: { fills?: Array<{ id: string; buyer: string; seller: string }> } } | undefined)?.book?.fills ?? []).find(
              (x) => x.id === f.id,
            );
            const vil = !!(fill && (fill.buyer.startsWith(NPC_PREFIX) || fill.seller.startsWith(NPC_PREFIX)));
            return `<li class="${vil ? 'npc' : ''}">${f.side === 'buy' ? '▲' : '▼'} ${money(f.price)} ×${f.qty}${f.mine ? ` · ${L('вы', 'you')}` : ''}${vil ? ` · <em class="tf-book-npc">${L('деревня', 'village')}</em>` : ''}</li>`;
          })
          .join('') || `<li class="tf-book-muted">${L('сделок ещё не было', 'no fills yet')}</li>`}</ul>
        <div class="tf-book-row">
          <button type="button" class="${side === 'buy' ? 'on' : ''}" data-bk="side" data-side="buy">${L('Купить', 'Buy')}</button>
          <button type="button" class="${side === 'sell' ? 'on' : ''}" data-bk="side" data-side="sell">${L('Продать', 'Sell')}</button>
          ${[1, 10, 50].map((n) => `<button type="button" class="${qty === n ? 'on' : ''}" data-bk="qty" data-n="${n}">×${n}</button>`).join('')}
          <span>${L('в сумке', 'bag')} ${view.me.have} · ${L('монет', 'coins')} ${view.me.coins}</span>
        </div>
        ${qLine}
        <h4>${L('Мои ордера', 'My orders')}</h4>
        ${orders}
        <h4>${L('Ящик хаба', 'Hub box')}</h4>
        <p>${box || L('пусто', 'empty')}</p>
      </div>
      <div class="tf-book-foot">
        <button type="button" class="tf-book-go buy" data-bk="buy" ${far ? 'disabled' : ''}>${L('Купить IOC', 'Buy IOC')}</button>
        <button type="button" class="tf-book-go sell" data-bk="sell" ${far ? 'disabled' : ''}>${L('Продать IOC', 'Sell IOC')}</button>
        <button type="button" class="tf-book-go limit" data-bk="limit" ${far ? 'disabled' : ''}>${L('Лимит', 'Limit')}</button>
        <button type="button" class="tf-book-go claim" data-bk="claim" ${far || boxN <= 0 ? 'disabled' : ''}>${L('Забрать', 'Claim')}</button>
      </div>`;
  }

  return {
    update(g) {
      const hubs = exchangeHubs(g.state);
      const near = hubs.some((h) => exchangeView(g.state, g.state.activeId, h, item).hub.near);
      chip.textContent = L('Биржа', 'Exchange');
      chip.hidden = !(near && sheet.hidden);
      if (open) {
        if (!hubs.length) close();
        else render(g);
      }
    },
  };
}
