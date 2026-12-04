/**
 * G08 exchange component. Pure DOM over an `ExchangeSource` (see dto.ts): the same component will be fed by the live
 * server source in G09/G10 and by a labelled fixture source in the lab. It never computes a tradable price: quotes and
 * results come from the source, and nothing is shown as filled until the source says so.
 */
import './exchange.css';
import type { ExBook, ExItem, ExQuote, ExResult, ExWallet, ExchangeSource, Lang, Side } from './dto.ts';
import { QTY_MAX } from './dto.ts';
import { bestAsk, bestBid, bookState, chartPoints, fmtAgo, fmtMoney, fmtQty, ladder, ohlc, quoteHealth, totalQty } from './derive.ts';

export interface ExchangeOptions {
  lang: Lang;
  /** Text of the always-visible badge, e.g. "LAB · MOCK DATA". Empty in production. */
  badge?: string;
  now?: () => number;
  pollMs?: number;
  onClose?: () => void;
}
export interface ExchangeHandle {
  refresh(): Promise<void>;
  setLang(l: Lang): void;
  destroy(): void;
  state(): { marketId: string; itemId: string; tab: string; side: Side; qty: number };
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function mountExchange(root: HTMLElement, source: ExchangeSource, opts: ExchangeOptions): ExchangeHandle {
  const now = opts.now ?? Date.now;
  let lang = opts.lang;
  const T = (ru: string, en: string): string => (lang === 'ru' ? ru : en);
  const regions = source.regions();
  let marketId = regions[0]!.marketId;
  let itemId = source.items(marketId)[0]!.itemId;
  let tab: 'simple' | 'adv' = 'simple';
  let side: Side = 'buy';
  let qty = 100;
  let book: ExBook | null = null;
  let wallet: ExWallet | null = null;
  let quote: ExQuote | null = null;
  let result: ExResult | null = null;
  let busy = false;
  let loadError = false;
  let epoch = 0;

  const el = document.createElement('div');
  el.className = 'ex';
  el.setAttribute('role', 'dialog');
  el.innerHTML = `<header class="ex-head"></header><div class="ex-main"><nav class="ex-items" id="exItems"></nav><section class="ex-body" id="exBody"></section></div><footer class="ex-foot" id="exFoot"></footer>`;
  root.append(el);
  const $ = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
  const head = $('.ex-head');
  const itemsEl = $('#exItems');
  const bodyEl = $('#exBody');
  const footEl = $('#exFoot');

  const items = (): ExItem[] => source.items(marketId);
  const item = (): ExItem => items().find((i) => i.itemId === itemId) ?? items()[0]!;
  const nm = (i: ExItem): string => i.name[lang];
  const regionName = (id: string): string => regions.find((r) => r.marketId === id)?.name[lang] ?? id;
  const money = (n: number): string => fmtMoney(n, lang);
  const stockOf = (): number => wallet?.stock[itemId] ?? 0;

  function renderHead(): void {
    el.setAttribute('aria-label', T('Биржа', 'Exchange'));
    head.innerHTML = `
      <div class="ex-title"><b>${T('Биржа', 'Exchange')}</b>${opts.badge ? `<span class="ex-badge" role="status">${esc(opts.badge)}</span>` : ''}</div>
      <div class="ex-regions" role="group" aria-label="${T('Регион', 'Region')}">${regions.map((r) => `<button type="button" class="ex-chip" data-region="${r.marketId}" aria-pressed="${r.marketId === marketId}">${esc(r.name[lang])}</button>`).join('')}</div>
      <div class="ex-tabs" role="tablist"><button type="button" role="tab" data-tab="simple" aria-selected="${tab === 'simple'}">${T('Просто', 'Simple')}</button><button type="button" role="tab" data-tab="adv" aria-selected="${tab === 'adv'}">${T('Подробно', 'Advanced')}</button></div>
      <button type="button" class="ex-icon" data-act="refresh" aria-label="${T('Обновить цены', 'Refresh prices')}">↻</button>
      ${opts.onClose ? `<button type="button" class="ex-icon ex-x" data-act="close" aria-label="${T('Закрыть', 'Close')}">✕</button>` : ''}`;
  }

  function renderItems(): void {
    itemsEl.innerHTML = items()
      .map((i) => `<button type="button" class="ex-item" data-item="${i.itemId}" aria-pressed="${i.itemId === itemId}" title="${esc(nm(i))}"><span class="ex-iname">${esc(nm(i))}</span>${i.uid ? `<small>${T('экземпляр', 'single unit')}</small>` : i.grade ? `<small>${T('сорт', 'grade')} ${esc(i.grade)}</small>` : ''}</button>`)
      .join('');
  }

  function banner(): string {
    if (loadError) return `<div class="ex-note warn" role="alert">⚠ ${T('Нет связи с биржей. Цены не показаны.', 'Cannot reach the exchange. Prices hidden.')}</div>`;
    if (!book) return `<div class="ex-note" role="status">${T('Загрузка…', 'Loading…')}</div>`;
    const st = bookState(book, now());
    if (st === 'stale') return `<div class="ex-note warn" role="alert">⚠ ${T('Цены устарели', 'Prices are stale')} (${fmtAgo(now() - book.asOf, lang)} ${T('назад', 'ago')}). ${T('Нажмите ↻, прежде чем торговать.', 'Press ↻ before trading.')}</div>`;
    if (st === 'empty') return `<div class="ex-note" role="status">∅ ${T('В этом регионе нет заявок на этот товар.', 'No orders for this item in this region.')}</div>`;
    if (st === 'one_sided') return `<div class="ex-note" role="status">◐ ${book.asks.length ? T('Нет заявок на покупку: продать сейчас нельзя.', 'No buy orders: you cannot sell right now.') : T('Нет заявок на продажу: купить сейчас нельзя.', 'No sell orders: you cannot buy right now.')}</div>`;
    return '';
  }

  function priceLine(): string {
    if (!book) return '';
    const a = bestAsk(book);
    const b = bestBid(book);
    return `<div class="ex-prices"><span>▲ ${T('Продают от', 'Sells from')} <b>${a == null ? '—' : money(a)}</b></span><span>▼ ${T('Покупают до', 'Buys up to')} <b>${b == null ? '—' : money(b)}</b></span></div>`;
  }

  function renderSimple(): void {
    const it = item();
    bodyEl.innerHTML = `
      <div id="exBanner">${banner()}</div>
      <h2 class="ex-h">${esc(nm(it))}</h2>
      <div id="exPrices">${priceLine()}</div>
      <div class="ex-two"><div class="ex-form">
      <div class="ex-seg" role="group" aria-label="${T('Действие', 'Action')}"><button type="button" data-side="buy" aria-pressed="${side === 'buy'}">▲ ${T('Купить', 'Buy')}</button><button type="button" data-side="sell" aria-pressed="${side === 'sell'}">▼ ${T('Продать', 'Sell')}</button></div>
      <div class="ex-qty"><button type="button" data-q="-1" aria-label="${T('Меньше', 'Less')}">−</button><input id="exQty" type="text" inputmode="numeric" autocomplete="off" aria-label="${T('Количество', 'Quantity')}" value="${qty}"><button type="button" data-q="1" aria-label="${T('Больше', 'More')}">+</button><button type="button" data-q="x10">×10</button><button type="button" data-q="max">${T('Макс', 'Max')}</button></div>
      <div id="exSum"></div></div>
      <div id="exQuote"></div></div>`;
    renderSum();
    renderQuote();
  }

  function renderSum(): void {
    const s = bodyEl.querySelector('#exSum');
    if (!s) return;
    s.innerHTML = `<dl class="ex-dl">
      <dt>${T('Количество', 'Quantity')}</dt><dd>${fmtQty(qty)}</dd>
      <dt>${T('Ваши деньги', 'Your cash')}</dt><dd>${wallet ? money(wallet.cash) : '—'}</dd>
      <dt>${T('На складе здесь', 'In stock here')}</dt><dd>${wallet ? fmtQty(stockOf()) : '—'}</dd>
      <dt>${T('Куда', 'Destination')}</dt><dd>${side === 'buy' ? T('Склад: ', 'Warehouse: ') : T('Со склада: ', 'From warehouse: ')}${esc(regionName(marketId))}</dd></dl>`;
  }

  const REASON = (r: string | undefined): string =>
    r === 'no_depth' ? T('Нет заявок по этой цене.', 'No orders to match.') :
    r === 'funds' ? T('Не хватает денег.', 'Not enough cash.') :
    r === 'stock' ? T('Не хватает товара на складе.', 'Not enough stock in the warehouse.') :
    r === 'bad_qty' ? T('Введите количество от 1.', 'Enter a quantity of 1 or more.') :
    r === 'revision' ? T('Цена изменилась, пока вы решали.', 'The price changed while you were deciding.') :
    r === 'expired' ? T('Расчёт устарел.', 'The quote expired.') : '';

  function renderQuote(): void {
    const box = bodyEl.querySelector('#exQuote');
    if (!box) return;
    if (result) {
      const ok = result.status === 'filled' || result.status === 'partial';
      box.innerHTML = `<div class="ex-card ${ok ? 'ok' : 'warn'}" role="status"><b>${ok ? '✔' : '✖'} ${result.status === 'filled' ? T('Сделка исполнена сервером', 'Filled (server confirmed)') : result.status === 'partial' ? T('Исполнено частично (сервер)', 'Partly filled (server confirmed)') : result.status === 'stale' ? T('Не исполнено: расчёт устарел', 'Not filled: quote out of date') : T('Отклонено', 'Rejected')}</b>
        ${ok ? `<div>${fmtQty(result.filled)} × ${esc(nm(item()))}</div><div>${side === 'buy' ? T('Заплачено', 'Paid') : T('Получено', 'Received')}: <b>${money(result.money)}</b> · ${T('комиссия', 'fee')} ${money(result.fee)}</div>` : `<div>${REASON(result.reason)}</div>`}</div>`;
      return;
    }
    if (busy) {
      box.innerHTML = `<div class="ex-card" role="status" aria-busy="true">⏳ ${T('Заявка отправлена. Ждём ответ сервера: пока ничего не исполнено.', 'Order sent. Waiting for the server: nothing is filled yet.')}</div>`;
      return;
    }
    if (!quote) {
      box.innerHTML = `<p class="ex-hint">${T('Нажмите «Узнать цену», чтобы сервер посчитал сделку по стакану.', 'Press “Get quote” and the server prices the trade against the book.')}</p>`;
      return;
    }
    const h = quoteHealth(quote, book, now());
    const left = Math.max(0, Math.ceil((quote.expiresAt - now()) / 1000));
    const lv = quote.levels.map((l) => `${fmtQty(l.qty)} × ${money(l.price)}`).join(' + ');
    box.innerHTML = `<div class="ex-card ${h === 'ok' ? '' : 'warn'}">
      <dl class="ex-dl">
        <dt>${T('Получите по этой цене', 'Fillable at this price')}</dt><dd>${fmtQty(quote.filled)} ${T('из', 'of')} ${fmtQty(quote.qty)}</dd>
        <dt>${T('Средняя цена', 'Average price')}</dt><dd>${quote.filled ? money(quote.avgPrice) : '—'}</dd>
        <dt>${T('Комиссия', 'Fee')}</dt><dd>${money(quote.fee)}</dd>
        <dt><b>${side === 'buy' ? T('Итого к оплате', 'Total to pay') : T('Итого получите', 'Total you get')}</b></dt><dd><b>${quote.filled ? money(quote.total) : '—'}</b></dd>
        <dt>${T('Сдвиг цены', 'Price slip')}</dt><dd>${(quote.slippageBp / 100).toFixed(2)}%</dd></dl>
      ${lv ? `<div class="ex-lv">${esc(lv)}</div>` : ''}
      ${quote.unfilled > 0 && quote.filled > 0 ? `<div class="ex-warn">⚠ ${T(`Глубины хватает только на ${fmtQty(quote.filled)}. Остальное не купить.`, `Depth covers only ${fmtQty(quote.filled)}. The rest cannot be matched.`)}</div>` : ''}
      ${quote.reason ? `<div class="ex-warn">✖ ${REASON(quote.reason)}</div>` : ''}
      ${h === 'revision' || h === 'expired' ? `<div class="ex-warn">⚠ ${REASON(h)} ${T('Узнайте цену заново.', 'Get a new quote.')}</div>` : h === 'ok' ? `<div class="ex-ttl" data-ttl>${T('Действует ещё', 'Valid for')} ${left} ${T('с', 's')}</div>` : ''}
    </div>`;
  }

  function renderAdv(): void {
    const it = item();
    const b = book;
    if (!b) {
      bodyEl.innerHTML = `<div id="exBanner">${banner()}</div>`;
      return;
    }
    const deepest = Math.max(totalQty(b.asks), totalQty(b.bids));
    const asks = ladder(b.asks, deepest).slice(0, 6).reverse();
    const bids = ladder(b.bids, deepest).slice(0, 6);
    const row = (l: { price: number; qty: number; cum: number; share: number }, kind: 'ask' | 'bid'): string =>
      `<li class="ex-lad ${kind}" style="--w:${Math.round(l.share * 100)}%"><span class="k">${kind === 'ask' ? T('ПРОД', 'ASK') : T('ПОК', 'BID')}</span><b>${money(l.price)}</b><span>${fmtQty(l.qty)}</span><small>Σ ${fmtQty(l.cum)}</small></li>`;
    const sp = bestAsk(b) != null && bestBid(b) != null ? money(bestAsk(b)! - bestBid(b)!) : '—';
    const o = ohlc(b.fills);
    const pts = chartPoints(b.fills);
    const poly = pts.map((p) => `${(4 + p.x * 192).toFixed(1)},${(46 - p.y * 40).toFixed(1)}`).join(' ');
    const fills = [...b.fills].sort((x, y) => y.tick - x.tick).slice(0, 5);
    const mine = wallet?.orders.filter((x) => x.itemId === itemId) ?? [];
    bodyEl.innerHTML = `
      <div id="exBanner">${banner()}</div>
      <div class="ex-grid">
        <section class="ex-pane" aria-label="${T('Стакан заявок', 'Order book')}"><h3>${T('Стакан', 'Order book')} · ${esc(nm(it))}</h3>
          ${b.asks.length || b.bids.length ? `<ul class="ex-ladder">${asks.map((l) => row(l, 'ask')).join('')}<li class="ex-spread">${T('Разрыв', 'Spread')} ${sp}</li>${bids.map((l) => row(l, 'bid')).join('')}</ul>` : `<p class="ex-hint">${T('Глубина нулевая.', 'Zero depth.')}</p>`}
        </section>
        <section class="ex-pane" aria-label="${T('История сделок', 'Trade history')}"><h3>${T('Цена по реальным сделкам', 'Price from real fills')}</h3>
          ${o ? `<svg class="ex-chart" viewBox="0 0 200 52" role="img" aria-label="${T('График цены сделок', 'Fill price chart')}">${pts.length ? `<polyline points="${poly}" fill="none" stroke-width="2"/>` : ''}</svg>
          <dl class="ex-dl tight"><dt>${T('Открытие / закрытие', 'Open / close')}</dt><dd>${money(o.open)} / ${money(o.close)}</dd><dt>${T('Мин / макс', 'Low / high')}</dt><dd>${money(o.low)} / ${money(o.high)}</dd><dt>${T('Объём 24ч', 'Volume 24h')}</dt><dd>${fmtQty(b.volume24h)}</dd></dl>
          <ul class="ex-fills">${fills.map((f) => `<li><span>${f.side === 'buy' ? '▲' : '▼'}</span><b>${money(f.price)}</b><span>${fmtQty(f.qty)}</span></li>`).join('')}</ul>` : `<p class="ex-hint">${T('Сделок ещё не было, истории цены нет. Цены NPC — только ориентир.', 'No trades yet, so no price history. NPC prices are indicative only.')}</p>`}
        </section>
        <section class="ex-pane" aria-label="${T('Мои деньги и заявки', 'My money and orders')}"><h3>${T('Деньги и заявки', 'Money and orders')}</h3>
          <dl class="ex-dl tight"><dt>${T('Свободные деньги', 'Free cash')}</dt><dd>${wallet ? money(wallet.cash) : '—'}</dd><dt>${T('В залоге заявок', 'Held in orders')}</dt><dd>${wallet ? money(wallet.escrowCash) : '—'}</dd><dt>${T('Товар в залоге', 'Items held')}</dt><dd>${wallet ? fmtQty(wallet.escrowItems[itemId] ?? 0) : '—'}</dd></dl>
          ${mine.length ? `<ul class="ex-orders">${mine.map((m) => `<li><span>${m.side === 'buy' ? '▲' : '▼'} ${m.side === 'buy' ? T('Куплю', 'Buy') : T('Продам', 'Sell')}</span><b>${money(m.price)}</b><span>${fmtQty(m.filled)}/${fmtQty(m.qty)}</span></li>`).join('')}</ul>` : `<p class="ex-hint">${T('Открытых заявок нет.', 'No open orders.')}</p>`}
        </section>
      </div>`;
  }

  function primary(): { label: string; act: string; disabled: boolean } {
    if (tab === 'adv') return { label: T('К сделке', 'To trade'), act: 'simple', disabled: false };
    if (busy) return { label: T('Ждём сервер…', 'Waiting for server…'), act: '', disabled: true };
    if (result) return { label: T('Новая заявка', 'New order'), act: 'reset', disabled: false };
    const stale = book ? bookState(book, now()) === 'stale' : true;
    if (!quote) return { label: T('Узнать цену', 'Get quote'), act: 'quote', disabled: qty <= 0 || stale || loadError };
    const h = quoteHealth(quote, book, now());
    if (h === 'ok') return { label: `${side === 'buy' ? T('Купить за', 'Buy for') : T('Продать за', 'Sell for')} ${money(quote.total)}`, act: 'confirm', disabled: false };
    if (h === 'bad') return { label: T('Измените количество', 'Change quantity'), act: '', disabled: true };
    return { label: T('Узнать цену заново', 'Get new quote'), act: 'quote', disabled: stale };
  }

  function renderFoot(): void {
    const p = primary();
    footEl.innerHTML = `<div class="ex-wal" aria-label="${T('Кошелёк', 'Wallet')}"><span>${T('Деньги', 'Cash')} <b>${wallet ? money(wallet.cash) : '—'}</b></span><span>${T('В залоге', 'Held')} <b>${wallet ? money(wallet.escrowCash) : '—'}</b></span></div>
      <button type="button" class="ex-go" data-act="${p.act}" ${p.disabled ? 'disabled' : ''} aria-live="polite">${esc(p.label)}</button>`;
  }

  function renderAll(): void {
    renderHead();
    renderItems();
    if (tab === 'simple') renderSimple();
    else renderAdv();
    renderFoot();
  }

  async function load(): Promise<void> {
    const my = ++epoch;
    try {
      const [b, w] = await Promise.all([source.book(marketId, itemId), source.wallet(marketId)]);
      if (my !== epoch) return;
      book = b;
      wallet = w;
      loadError = false;
    } catch {
      if (my !== epoch) return;
      loadError = true;
    }
    if (tab === 'simple') {
      const q = bodyEl.querySelector('#exBanner');
      if (q && bodyEl.querySelector('#exQty')) {
        q.innerHTML = banner();
        (bodyEl.querySelector('#exPrices') as HTMLElement).innerHTML = priceLine();
        renderSum();
        renderQuote();
      } else renderSimple();
    } else renderAdv();
    renderFoot();
  }

  function select(m: string, i: string): void {
    if (m === marketId && i === itemId) return;
    marketId = m;
    if (!items().some((x) => x.itemId === i)) i = items()[0]!.itemId;
    itemId = i;
    book = null;
    quote = null;
    result = null;
    busy = false;
    renderAll();
    void load();
  }

  async function getQuote(): Promise<void> {
    if (busy) return;
    busy = true;
    result = null;
    quote = null;
    renderQuote();
    renderFoot();
    try {
      quote = await source.quote({ marketId, itemId, side, qty });
    } catch {
      loadError = true;
    }
    busy = false;
    if (tab === 'simple') {
      renderQuote();
      const bn = bodyEl.querySelector('#exBanner');
      if (bn) bn.innerHTML = banner();
    }
    renderFoot();
  }

  async function confirm(): Promise<void> {
    if (busy || !quote) return;
    const q = quote;
    busy = true;
    renderQuote();
    renderFoot();
    try {
      result = await source.submit(q.quoteId);
    } catch {
      result = { quoteId: q.quoteId, status: 'rejected', filled: 0, money: 0, fee: 0 };
    }
    busy = false;
    quote = null;
    await load();
    renderQuote();
    renderFoot();
  }

  const setQty = (n: number): void => {
    qty = Math.max(0, Math.min(QTY_MAX, Math.floor(n) || 0));
    quote = null;
    result = null;
    const input = bodyEl.querySelector('#exQty') as HTMLInputElement | null;
    if (input && document.activeElement !== input) input.value = String(qty);
    renderSum();
    renderQuote();
    renderFoot();
  };

  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const region = t.closest('[data-region]') as HTMLElement | null;
    if (region) return select(region.dataset.region!, itemId);
    const it = t.closest('[data-item]') as HTMLElement | null;
    if (it) return select(marketId, it.dataset.item!);
    const tb = t.closest('[data-tab]') as HTMLElement | null;
    if (tb) {
      tab = tb.dataset.tab as typeof tab;
      return renderAll();
    }
    const sd = t.closest('[data-side]') as HTMLElement | null;
    if (sd) {
      side = sd.dataset.side as Side;
      quote = null;
      result = null;
      return renderAll();
    }
    const qb = t.closest('[data-q]') as HTMLElement | null;
    if (qb) {
      const v = qb.dataset.q!;
      const max = side === 'sell' ? stockOf() : book ? totalQty(book.asks) : 0;
      if (v === 'max') setQty(max);
      else if (v === 'x10') setQty(Math.max(1, qty) * 10);
      else setQty(qty + Number(v) * (qty >= 1000 ? 100 : qty >= 100 ? 10 : 1));
      const input = bodyEl.querySelector('#exQty') as HTMLInputElement | null;
      if (input) input.value = String(qty);
      return;
    }
    const act = (t.closest('[data-act]') as HTMLElement | null)?.dataset.act;
    if (act === 'refresh') return void load();
    if (act === 'close') return opts.onClose?.();
    if (act === 'simple') {
      tab = 'simple';
      return renderAll();
    }
    if (act === 'reset') {
      result = null;
      quote = null;
      renderSimple();
      return renderFoot();
    }
    if (act === 'quote') return void getQuote();
    if (act === 'confirm') return void confirm();
  });
  el.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id !== 'exQty') return;
    const digits = t.value.replace(/\D/g, '').slice(0, 10);
    setQty(Number(digits));
  });
  el.addEventListener('blur', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'exQty') t.value = String(qty);
  }, true);

  const tick = setInterval(() => {
    if (tab === 'simple' && !busy && !result) {
      const bn = bodyEl.querySelector('#exBanner');
      if (bn) bn.innerHTML = banner();
      if (quote) {
        const h = quoteHealth(quote, book, now());
        const ttl = bodyEl.querySelector('[data-ttl]');
        if (h === 'ok' && ttl) ttl.textContent = `${T('Действует ещё', 'Valid for')} ${Math.max(0, Math.ceil((quote.expiresAt - now()) / 1000))} ${T('с', 's')}`;
        else renderQuote();
      }
      renderFoot();
    }
  }, 500);
  const poll = setInterval(() => {
    if (!busy && !result) void load();
  }, opts.pollMs ?? 8000);

  renderAll();
  void load();

  return {
    refresh: load,
    setLang(l) {
      lang = l;
      renderAll();
    },
    destroy() {
      clearInterval(tick);
      clearInterval(poll);
      el.remove();
    },
    state: () => ({ marketId, itemId, tab, side, qty }),
  };
}
