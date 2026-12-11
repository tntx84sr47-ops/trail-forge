/**
 * E1 windows: the village market (goods / packs / parcels) and the player exchange (players / family store).
 * Plain HTML strings + one delegated binder, like the other generic panels; hud.ts frames them in the
 * fixed header + scrolling middle + pinned footer. Every tap sends a command with a fresh `txId`.
 */
import { t } from '../i18n';
import { courierCardHtml, routeSubHtml } from './courier-ui.ts'; // ==== LEAD ==== G-8b
import { ITEMS } from '../data/items';
import { gi, esc } from './gicon';
import { itemIcon as artIcon, gradeChip, rowMax } from './panels/items-art.ts';
import type { InvStack } from '@shared/types.ts';
import type { Game as GameApi } from '@shared/types.ts';
import type { GameState } from '@shared/types.ts';
import {
  EXCHANGE_R,
  EXCHANGE_MAX_KINDS,
  PACK_SPEED_CART,
  PACK_SPEED_FOOT,
  PACK_SPEED_MOUNTED,
  PACK_UNITS,
  POSTAGE,
  SPREAD,
  STEAL_R,
  STOCK_ITEM,
  buyNow,
  canUseFamilyStore,
  exchangeCandidates,
  exchangeOf,
  hasCartNear,
  marketBonus,
  marketNear,
  marketRows,
  packPayout,
  packRoutes,
  villageCanPay,
  sellFit,
  parcelsFor,
  partnerOf,
  sellNow,
  quoteAt,
  villageMarket,
  type TradeKey,
  type Offer,
} from '@shared/market.ts';
import { getLocale } from '../i18n';
import { itemQty } from '@shared/inventory.ts';
import { tradeQty } from '@shared/market-take.ts';
import { seasonalBias } from '@shared/liveops/seasonal-bias.ts';
import { liveopsChipText, seasonalLiveopsChip } from '@shared/liveops/seasonal-chip.ts';
import { isHarvestTradeKey } from '@shared/liveops/seasonal-market.ts';
import { packDestGuide } from '@shared/pack-dest-guide.ts';
import { HASH0, hashInto } from './panels/items-sig.ts';
import { emptyExchangeHtml, emptyMarketHtml, mapShowDetail, nearestVillage } from './panels/market-empty.ts'; // S-fef2336 (WORLD for ITEMS)

type MarketTab = 'goods' | 'packs' | 'parcels';
type ExchangeTab = 'players' | 'family';

const ui = {
  mTab: 'goods' as MarketTab,
  xTab: 'players' as ExchangeTab,
  qty: 1,
  parcelTo: '',
  parcelItem: '',
};

let txN = 0;
/** Unique per tap; the server drops a repeated one, so a double tap or a replay charges once. */
function tx(game: GameApi): string {
  txN += 1;
  return `${game.state.activeId}.${Date.now().toString(36)}.${txN}.${Math.floor(Math.random() * 1e6).toString(36)}`;
}

const nm = (id: string) => {
  const k = 'item.' + id;
  const v = t(k);
  return v !== k ? v : id;
};
const itemIcon = (id: string) => gi(id) || ITEMS[id as keyof typeof ITEMS]?.icon || '';
const loc = (n: { ru: string; en: string }) => (getLocale() === 'ru' ? n.ru : n.en);
const fill = (s: string, a: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(a[k] ?? ''));

function who(state: GameState, id: string): string {
  const p = state.players[id];
  if (!p) return id;
  if (id === state.activeId) return t('exch.you');
  return t('together.char.' + p.char);
}

function bagKinds(state: GameState): Array<{ id: string; qty: number }> {
  const out = new Map<string, number>();
  for (const s of state.inventory) if (s.uid === undefined && s.g === undefined && s.dur === undefined) out.set(s.id, (out.get(s.id) ?? 0) + s.qty); // B4: plain stacks only; instances below
  return [...out.entries()].map(([id, qty]) => ({ id, qty })).filter((x) => x.qty > 0 && x.id in ITEMS);
}

function carried(state: GameState, key: TradeKey): number {
  return tradeQty(state.inventory, STOCK_ITEM[key]); // W2-07 s3: like-new crafted tools count (what the market takes)
}

/** Cheap fingerprint of everything these windows draw; hud re-renders only when it changes. */
export function e1Signature(game: GameApi): string {
  const s = game.state;
  const near = marketNear(s);
  const mk = s.market;
  // Audit B: checked every frame while the market is open — an allocation-free hash (was a JSON string of all of it).
  let h = HASH0;
  h = hashInto(h, s.panel);
  h = hashInto(h, getLocale()); // W2-07: a language switch redraws the market / exchange (it stayed in the old language)
  h = hashInto(h, ui.mTab);
  h = hashInto(h, ui.xTab);
  h = hashInto(h, ui.qty);
  h = hashInto(h, s.coins);
  h = hashInto(h, s.inventory);
  h = hashInto(h, s.activeId);
  h = hashInto(h, near?.id);
  // village stock grows by fractions every tick: only whole units are shown, so only whole units may redraw the window
  if (near) for (const k in near.stock) h = hashInto(hashInto(h, k), Math.floor(Number((near.stock as unknown as Record<string, number>)[k])));
  h = hashInto(h, mk?.packs?.[s.activeId]);
  h = hashInto(h, mk?.trades);
  h = hashInto(h, mk?.family);
  h = hashInto(h, mk?.parcels);
  for (const k in s.players) h = hashInto(h, k);
  h = hashInto(h, exchangeCandidates(s));
  h = hashInto(h, s.player.mounted);
  h = hashInto(h, s.familyMode ? 1 : 0); // S-fef2336: the Exchange tabs / Family store button follow family mode
  if (!near) { const nv = nearestVillage(s); h = hashInto(hashInto(h, nv?.id), nv?.m); } // S-fef2336: «Nearest village: …, 230 m» stays true while walking
  // G226/G230/G231: liveops banner bits must refresh when the calendar flips
  const biasSig = seasonalBias(Date.now(), s.mapId);
  h = hashInto(h, biasSig.harvest ? 1 : 0);
  h = hashInto(h, biasSig.lanternWeek ? 1 : 0);
  h = hashInto(h, biasSig.stormBias > 0 ? 1 : 0);
  h = hashInto(h, biasSig.headline?.id ?? '');
  // G229: deliver-ready pulse on packs tab
  h = hashInto(h, packDestGuide(s)?.phase ?? '');
  return h.toString(36);
}

function tabs<T extends string>(cur: T, list: Array<[T, string]>, attr: string): string {
  return `<div class="mk-tabs" role="tablist">${list
    .map(([id, label]) => `<button type="button" class="mk-tab${cur === id ? ' on' : ''}" ${attr}="${id}">${esc(label)}</button>`)
    .join('')}</div>`;
}

function qtyChips(): string {
  return `<div class="mk-qty"><span>${esc(t('market.amount'))}</span>${[1, 5, 10]
    .map((n) => `<button type="button" class="mk-chip${ui.qty === n ? ' on' : ''}" data-mq="${n}">${n}</button>`)
    .join('')}</div>`;
}

// ------------------------------------------------------------------ market

export function marketHtml(game: GameApi): string {
  const s = game.state;
  const near = marketNear(s);
  const head = `<h3>${esc(t('market.title'))}${near ? ' · ' + esc(loc(near.name)) : ''}</h3>`;
  const close = `<button type="button" data-x="1">${esc(t('ui.close'))}</button>`;
  const wallet = `<div class="mk-wallet">${gi('coins') || '🪙'} <b>${s.coins}</b> ${esc(t('market.coins'))}</div>`;
  const bar = tabs<MarketTab>(
    ui.mTab,
    [
      ['goods', t('market.tab_goods')],
      ['packs', t('market.tab_packs')],
      ['parcels', t('market.tab_parcels')],
    ],
    'data-mt',
  );
  // S-fef2336: away from every village (and no pack to haul) — icon, nearest village, «Show on the map»; no tabs, no wallet, short card
  if (!near && !s.market?.packs?.[s.activeId]) return `${head}<div class="mk-sheet mk-sheet-empty">${emptyMarketHtml(s, { t, esc, loc, fill })}</div>${close}`;
  let body = '';
  if (ui.mTab === 'packs') body = packsHtml(game, near?.id);
  else if (!near) body = `<p class="mk-note">${esc(t('market.none'))}</p>`;
  else if (ui.mTab === 'goods') body = goodsHtml(game, near.id);
  else body = parcelsHtml(game, near.id);
  return `${head}<div class="mk-sheet">${wallet}${bar}${body}</div>${close}`;
}

function goodsHtml(game: GameApi, villageId: string): string {
  const s = game.state;
  const m = villageMarket(s, villageId)!;
  const bonus = marketBonus(s);
  const n = ui.qty;
  // G226: liveops harvest banner + tint crop rows (quotes already G192)
  const bias = seasonalBias(Date.now(), s.mapId);
  const liveops = seasonalLiveopsChip(bias);
  const locChip = getLocale() === 'ru' ? 'ru' : 'en';
  // G231/G233: harvest / lantern / storm / headline event market banners
  const liveopsNote = liveops
      ? `<p class="mk-liveops ${liveops.kind}" data-liveops="${liveops.kind}">${esc(liveopsChipText(liveops, locChip))}</p>`
      : '';
  const at = quoteAt(s);
  const rows = marketRows(s, villageId, at.nowMs)
    .map((r) => {
      const buyCost = buyNow(m, r.key, n, bonus, at); // W2-07 s5: the button shows what the trade charges (harvest included)
      const have = carried(s, r.key);
      // W2-07 s5: the stall takes what still fits (its stock is fractional: the village produces), as the trade does
      const room = Math.max(0, Math.floor(m.cap - m.stock[r.key]));
      const want = Math.min(n, room);
      const full = want > 0 ? sellNow(m, r.key, want, bonus, at) : 0;
      const canBuy = r.buyable >= n && s.coins >= buyCost;
      const funded = want > 0 && villageCanPay(m, full); // ITEMS E0: the village pays from its treasury
      // W2-07: a treasury too small for the whole batch buys what it can pay for (the button says how many)
      const sellN = want === 0 ? 0 : funded || have < n ? want : sellFit(m, r.key, want, bonus, at);
      const sellGain = sellN > 0 ? sellNow(m, r.key, sellN, bonus, at) : full;
      const canSell = have >= n && sellN >= 1;
      const pct = Math.round(r.trend * 100);
      const trend =
        pct >= 8
          ? `<i class="mk-tr up">▲ ${esc(t('market.dear'))}</i>`
          : pct <= -8
            ? `<i class="mk-tr down">▼ ${esc(t('market.cheap'))}</i>`
            : '';
      const harvestRow = bias.harvest && isHarvestTradeKey(r.key) ? ' harvest' : '';
      return `<div class="mk-row${harvestRow}" data-k="${r.key}"${harvestRow ? ' data-harvest="1"' : ''}>
        <span class="mk-ic">${itemIcon(r.item)}</span>
        <span class="mk-nm"><b>${esc(nm(r.item))}</b><small>${esc(t('market.stock'))} ${r.stock} · ${esc(t('market.have'))} ${have}</small>${trend}</span>
        <button type="button" class="mk-b buy" data-mb="${r.key}"${canBuy ? '' : ' disabled'}>${esc(t('market.buy'))} ×${n}<br><small>${buyCost}</small></button>
        <button type="button" class="mk-b sell" data-ms="${r.key}" data-n="${sellN || n}"${sellN > 0 && sellN < n ? ' data-part="1"' : ''}${canSell ? '' : ' disabled'}>${esc(t('market.sell'))} ×${sellN || n}<br><small>${sellN > 0 ? sellGain : room === 0 ? '—' : esc(t('market.no_coins_short'))}</small></button>
      </div>`;
    })
    .join('');
  const treasury = `<p class="mk-note" data-treasury>${esc(fill(t('market.treasury'), { coins: Math.floor(m.stock.coins) }))}</p>`; // ITEMS E0
  return `${qtyChips()}${liveopsNote}<p class="mk-note">${esc(fill(t('market.fee'), { n: Math.round(SPREAD * 100) }))}</p>${treasury}${rows}`;
}

function routeLine(game: GameApi, r: ReturnType<typeof packRoutes>[number]): string {
  const s = game.state;
  const to = villageMarket(s, r.to)!;
  const from = villageMarket(s, r.from)!;
  return fill(t('market.pack_route'), {
    good: nm(STOCK_ITEM[r.key]),
    from: loc(from.name),
    to: loc(to.name),
    dist: r.dist,
    cost: r.cost,
    payout: r.payout,
    profit: r.profit,
  });
}

function packsHtml(game: GameApi, here: string | undefined): string {
  const s = game.state;
  const pack = s.market.packs[s.activeId];
  const best = packRoutes(s, undefined, 1)[0];
  const parts: string[] = [];
  parts.push(
    `<p class="mk-best">${best ? esc(fill(t('market.pack_best'), { line: routeLine(game, best) })) : esc(t('market.pack_no_routes'))}</p>`,
  );
  parts.push(
    `<p class="mk-note">${esc(
      fill(t('market.pack_slow'), {
        foot: PACK_SPEED_FOOT,
        mounted: PACK_SPEED_MOUNTED,
        cart: PACK_SPEED_CART,
      }),
    )}</p>`,
  );
  if (pack) {
    const from = villageMarket(s, pack.from);
    const to = here ? villageMarket(s, here) : null;
    const bound = pack.to ? villageMarket(s, pack.to) : null;
    let deliver = '';
    if (!to) deliver = `<p class="mk-note">${esc(bound ? fill(t('market.pack_go_to'), { to: loc(bound.name) }) : t('market.none'))}</p>`;
    else if (from && to.id === from.id) deliver = `<p class="mk-note">${esc(t('market.pack_from_here'))}</p>`;
    else if (pack.to && to.id !== pack.to) {
      // G143: wrong village for a bound pack
      deliver = `<p class="mk-note">${esc(fill(t('market.pack_wrong_dest'), { to: bound ? loc(bound.name) : pack.to }))}</p><button type="button" class="mk-b big buy" data-pd="1" disabled>${esc(fill(t('market.pack_deliver'), { n: 0 }))}</button>`;
    } else if (from) {
      const pay = Math.floor(packPayout(from, to, pack.key, pack.qty) * (1 + marketBonus(s, hasCartNear(s, s.activeId) ? 0.05 : 0)));
      const room = to.stock[pack.key] + pack.qty <= to.cap;
      const paid = villageCanPay(to, pay);
      const why = !room ? t('market.pack_full') : !paid ? fill(t('market.no_coins'), { coins: Math.floor(to.stock.coins) }) : '';
      // G229: pulse Deliver when haul phase is ready at this market
      const ready = packDestGuide(s)?.phase === 'ready' && room && paid;
      deliver = `<button type="button" class="mk-b big buy${ready ? ' ready' : ''}" data-pd="1"${room && paid ? '' : ' disabled'}${ready ? ' data-haul-ready="1"' : ''}>${esc(fill(t('market.pack_deliver'), { n: pay }))}</button>${why ? `<p class="mk-note">${esc(why)}</p>` : ''}`;
    }
    parts.push(
      `<div class="mk-card" data-pack-to="${esc(pack.to ?? '')}"><span class="mk-ic">${itemIcon(STOCK_ITEM[pack.key])}</span><span class="mk-nm"><b>${esc(
        fill(t('market.pack_have'), {
          good: nm(STOCK_ITEM[pack.key]),
          n: pack.qty,
          from: from ? loc(from.name) : '?',
          paid: pack.paid,
          to: bound ? ` → ${loc(bound.name)}` : '',
        }),
      )}</b></span></div>${deliver}`,
    );
  } else if (here) {
    const routes = packRoutes(s, here, 4);
    parts.push(courierCardHtml(game)); // ==== LEAD ==== G-8b courier card above the routes
    if (!routes.length) parts.push(`<p class="mk-note">${esc(t('market.pack_none_here'))}</p>`);
    for (const r of routes) {
      // G141: same rule as pack-ui — no Buy when the destination village cannot pay
      const can = s.coins >= r.cost && r.funded;
      parts.push(
        `<div class="mk-row${r.funded ? '' : ' unfunded'}"><span class="mk-ic">${itemIcon(STOCK_ITEM[r.key])}</span><span class="mk-nm"><b>${esc(
          routeLine(game, r),
        )}</b>${routeSubHtml(game, r.from, r.to)}${r.funded ? '' : `<small>${esc(t('market.route_unfunded'))}</small>`}</span><button type="button" class="mk-b buy" data-pb="${r.key}" data-to="${r.to}"${can ? '' : ' disabled'}>${esc(
          r.funded ? fill(t('market.pack_buy'), { n: PACK_UNITS }) : t('market.no_coins_short'),
        )}</button></div>`,
      );
    }
  } else {
    parts.push(`<p class="mk-note">${esc(t('market.none'))}</p>`);
  }
  if (s.familyMode) parts.push(`<p class="mk-note">${esc(t('market.pack_family'))}</p>`);
  else {
    const prey = Object.keys(s.market.packs).filter((id) => id !== s.activeId && nearBy(s, id));
    parts.push(`<p class="mk-note">${esc(t('market.pack_hc'))}</p>`);
    for (const id of prey)
      parts.push(
        `<div class="mk-row"><span class="mk-nm"><b>${esc(who(s, id))}</b></span><button type="button" class="mk-b sell" data-ps="${esc(id)}">${esc(t('market.pack_steal'))}</button></div>`,
      );
  }
  return parts.join('');
}

function nearBy(s: GameState, id: string): boolean {
  const a = s.slices[id]?.player.position;
  if (!a) return false;
  return Math.hypot(a.x - s.player.position.x, a.z - s.player.position.z) <= STEAL_R + 0.5;
}

function parcelsHtml(game: GameApi, here: string): string {
  const s = game.state;
  const kinds = bagKinds(s);
  const people = Object.keys(s.players).filter((id) => s.players[id]!.profile !== undefined);
  if (!people.includes(ui.parcelTo)) ui.parcelTo = people.find((id) => id !== s.activeId) ?? people[0] ?? '';
  if (!kinds.some((k) => k.id === ui.parcelItem)) ui.parcelItem = kinds[0]?.id ?? '';
  const waiting = parcelsFor(s, s.activeId, here);
  const elsewhere = parcelsFor(s, s.activeId).length - waiting.length;
  const opt = (v: string, label: string, cur: string) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(label)}</option>`;
  const send = `<div class="mk-card col"><b>${esc(t('market.parcel_title'))}</b>
    <label class="mk-sel">${esc(t('market.parcel_to'))}<select data-pr="to">${people.map((id) => opt(id, who(s, id), ui.parcelTo)).join('')}</select></label>
    <label class="mk-sel">${esc(t('market.parcel_item'))}<select data-pr="item">${kinds.map((k) => opt(k.id, `${nm(k.id)} (${k.qty})`, ui.parcelItem)).join('')}</select></label>
    ${qtyChips()}
    <button type="button" class="mk-b big" data-psend="1"${ui.parcelItem && s.coins >= POSTAGE && itemQty(s.inventory, ui.parcelItem as never) >= ui.qty ? '' : ' disabled'}>${esc(fill(t('market.parcel_send'), { n: POSTAGE }))}</button></div>`;
  const list = waiting.length
    ? waiting
        .map(
          (p) =>
            `<div class="mk-row"><span class="mk-ic">${itemIcon(p.item)}</span><span class="mk-nm"><b>${esc(nm(p.item))} ×${p.qty}</b><small>${esc(who(s, p.from))}</small></span><button type="button" class="mk-b buy" data-pc="${esc(p.id)}">${esc(t('market.parcel_claim'))}</button></div>`,
        )
        .join('')
    : `<p class="mk-note">${esc(t('market.parcel_none'))}</p>`;
  return `${send}<h4 class="mk-h">${esc(t('market.parcel_waiting'))}</h4>${list}${elsewhere > 0 ? `<p class="mk-note">${esc(fill(t('market.parcel_elsewhere'), { n: elsewhere }))}</p>` : ''}`;
}

export function bindMarket(panel: HTMLElement, game: GameApi, rerender: () => void): void {
  const sheet = panel.querySelector<HTMLElement>('.mk-sheet');
  if (!sheet) return;
  sheet.onclick = (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const d = el.dataset;
    const s = game.state;
    if (d.mt) ui.mTab = d.mt as MarketTab;
    else if (d.mq) ui.qty = Number(d.mq);
    else if (d.mb || d.ms) {
      const near = marketNear(s);
      if (!near) return;
      const sell = !d.mb;
      // W2-07: a sale asks «up to» the shown amount, so a treasury that changed since the render pays what it can
      const trade = { type: 'villageTrade', villageId: near.id, side: sell ? 'sell' : 'buy', key: (d.mb ?? d.ms)!, amount: sell ? Number(d.n) || ui.qty : ui.qty, txId: tx(game), ...(sell ? { upTo: true } : {}) };
      game.command(trade as never);
    } else if (d.pb) {
      const near = marketNear(s);
      // G143: data-to binds Buy to the route's destination village
      if (near) game.command({ type: 'packBuy', villageId: near.id, key: d.pb, to: d.to || undefined, txId: tx(game) });
    } else if (d.pd) game.command({ type: 'packDeliver', txId: tx(game) });
    else if (d.ps) game.command({ type: 'packSteal', from: d.ps, txId: tx(game) });
    else if (d.psend) {
      const near = marketNear(s);
      if (near && ui.parcelItem && ui.parcelTo)
        game.command({ type: 'parcelSend', villageId: near.id, to: ui.parcelTo, item: ui.parcelItem, qty: ui.qty, txId: tx(game) });
    } else if (d.pc) game.command({ type: 'parcelClaim', id: d.pc, txId: tx(game) });
    else if (d.mapgo) {
      // S-fef2336: «Show on the map» — close this window, the map opens with a pin on the nearest village
      const v = nearestVillage(s);
      if (!v) return;
      game.command({ type: 'openPanel', panel: null });
      window.dispatchEvent(new CustomEvent('tf:map-show', { detail: mapShowDetail(v, loc(v.name)) }));
      return;
    } else return;
    rerender();
  };
  sheet.onchange = (ev) => {
    const el = ev.target as HTMLSelectElement;
    const k = el.dataset?.pr;
    if (k === 'to') ui.parcelTo = el.value;
    else if (k === 'item') ui.parcelItem = el.value;
    else return;
    rerender();
  };
}

// ---------------------------------------------------------------- exchange

export function exchangeHtml(game: GameApi): string {
  const s = game.state;
  const head = `<h3>${esc(t('exch.title'))}</h3>`;
  const close = `<button type="button" data-x="1">${esc(t('ui.close'))}</button>`;
  const x = exchangeOf(s, s.activeId);
  // S-fef2336: nobody in reach on the Players tab — icon + one line + «Family store»; tabs only when the family store exists
  const fam = !!s.familyMode; // same rule as the Family store tab (familyHtml); rights only grey its buttons
  if (!x && ui.xTab !== 'family' && !exchangeCandidates(s).length)
    return `${head}<div class="mk-sheet mk-sheet-empty">${fam ? tabs<ExchangeTab>(ui.xTab, [['players', t('exch.tab_players')], ['family', t('exch.tab_family')]], 'data-xt') : ''}${emptyExchangeHtml({ t, esc, loc, fill }, EXCHANGE_R, fam)}</div>${close}`;
  const bar = x
    ? ''
    : tabs<ExchangeTab>(
        ui.xTab,
        [
          ['players', t('exch.tab_players')],
          ['family', t('exch.tab_family')],
        ],
        'data-xt',
      );
  let body = '';
  if (x) body = openExchangeHtml(game, x);
  else if (ui.xTab === 'family') body = familyHtml(game);
  else body = candidatesHtml(game);
  return `${head}<div class="mk-sheet">${bar}${body}</div>${close}`;
}

function candidatesHtml(game: GameApi): string {
  const s = game.state;
  const list = exchangeCandidates(s);
  const rows = list
    .map(
      (id) =>
        `<div class="mk-row"><span class="mk-nm"><b>${esc(who(s, id))}</b></span><button type="button" class="mk-b buy" data-xo="${esc(id)}">${esc(t('exch.invite'))}</button></div>`,
    )
    .join('');
  return `<p class="mk-note">${esc(t('exch.hint'))}</p>${rows || `<p class="mk-note">${esc(fill(t('exch.none'), { n: EXCHANGE_R }))}</p>`}`;
}

/** B4: one unique row (uid): art icon with grade frame, grade name and condition — what exactly changes hands. */
function uniqChip(r: { id: string; g?: number; dur?: number }): string {
  const cond = r.dur !== undefined ? ` ${Math.round(r.dur)}/${rowMax(r)}` : '';
  return `<span class="mk-chipv" data-uniq>${artIcon(r, 24)} ${esc(nm(r.id))} ${gradeChip(r)}${cond}</span>`;
}

function uniqRows(state: GameState, inOffer: readonly string[], attr: string, label: (on: boolean) => string, only?: (r: InvStack) => boolean): string {
  return state.inventory
    .filter((r) => r.uid !== undefined && (!only || only(r)))
    .map((r) => {
      const on = inOffer.includes(r.uid!);
      return `<div class="mk-row"><span class="mk-ic">${artIcon(r, 32)}</span><span class="mk-nm"><b>${esc(nm(r.id))}</b><small>${gradeChip(r)}${r.dur !== undefined ? ` ${Math.round(r.dur)}/${rowMax(r)}` : ''}</small></span><button type="button" class="mk-b${on ? '' : ' buy'}" ${attr}="${esc(r.uid!)}" data-d="${on ? -1 : 1}">${esc(label(on))}</button></div>`;
    })
    .join('');
}

function offerList(items: Record<string, number>, coins: number, view: Offer['view'] = [], graded: Offer['graded'] = []): string {
  const rows = Object.entries(items)
    .filter(([, q]) => q > 0)
    .map(([id, q]) => `<span class="mk-chipv">${itemIcon(id)} ${esc(nm(id))} ×${q}</span>`);
  for (const e of graded ?? []) rows.push(`<span class="mk-chipv" data-xgv="${esc(e.id)}|${e.g}">${itemIcon(e.id)} ${esc(nm(e.id))} · ${esc(t('items.crop.' + Math.min(2, e.g)))} ×${e.qty}</span>`);
  for (const r of view ?? []) rows.push(uniqChip(r));
  if (coins > 0) rows.push(`<span class="mk-chipv">${gi('coins') || '🪙'} ${coins}</span>`);
  return rows.join('') || `<span class="mk-note">${esc(t('exch.nothing'))}</span>`;
}

function openExchangeHtml(game: GameApi, x: NonNullable<ReturnType<typeof exchangeOf>>): string {
  const s = game.state;
  const me = s.activeId;
  const other = partnerOf(x, me);
  const mine = x.offer[me] ?? { coins: 0, items: {} };
  const theirs = x.offer[other] ?? { coins: 0, items: {} };
  const kinds = Object.keys(mine.items).filter((k) => mine.items[k]! > 0).length;
  const rows = bagKinds(s)
    .map((k) => {
      const cur = mine.items[k.id] ?? 0;
      const canAdd = cur < k.qty && (cur > 0 || kinds < EXCHANGE_MAX_KINDS);
      return `<div class="mk-row"><span class="mk-ic">${itemIcon(k.id)}</span><span class="mk-nm"><b>${esc(nm(k.id))}</b><small>${k.qty}</small></span>
        <span class="mk-step"><button type="button" class="mk-b" data-xi="${esc(k.id)}" data-d="-1"${cur > 0 ? '' : ' disabled'}>−</button><b>${cur}</b><button type="button" class="mk-b" data-xi="${esc(k.id)}" data-d="1"${canAdd ? '' : ' disabled'}>+</button></span></div>`;
    })
    .join('');
  // I9c: graded crop stacks in the bag, each grade its own stepper
  const gRows = s.inventory
    .filter((r) => r.uid === undefined && r.dur === undefined && r.g !== undefined && r.qty > 0)
    .map((r) => {
      const cur = mine.graded?.find((e) => e.id === r.id && e.g === r.g)?.qty ?? 0;
      const key = `${esc(r.id)}|${r.g}`;
      return `<div class="mk-row"><span class="mk-ic">${itemIcon(r.id)}</span><span class="mk-nm"><b>${esc(nm(r.id))}</b><small>${esc(t('items.crop.' + Math.min(2, r.g ?? 0)))} · ${r.qty}</small></span>
        <span class="mk-step"><button type="button" class="mk-b" data-xg="${key}" data-d="-1"${cur > 0 ? '' : ' disabled'}>−</button><b>${cur}</b><button type="button" class="mk-b" data-xg="${key}" data-d="1"${cur < r.qty ? '' : ' disabled'}>+</button></span></div>`;
    })
    .join('');
  const coinRow = `<div class="mk-row"><span class="mk-ic">${gi('coins') || '🪙'}</span><span class="mk-nm"><b>${esc(t('exch.coins'))}</b><small>${s.coins}</small></span>
    <span class="mk-step"><button type="button" class="mk-b" data-xc="-5"${mine.coins > 0 ? '' : ' disabled'}>−5</button><b>${mine.coins}</b><button type="button" class="mk-b" data-xc="5"${mine.coins + 5 <= s.coins ? '' : ' disabled'}>+5</button></span></div>`;
  const iOk = !!x.ok[me];
  const theyOk = !!x.ok[other];
  const status = iOk
    ? esc(t('exch.you_ok'))
    : theyOk
      ? esc(fill(t('exch.they_ok'), { who: who(s, other) }))
      : esc(t('exch.waiting'));
  return `<div class="mk-xwrap">
    <div class="mk-xcol"><h4 class="mk-h">${esc(t('exch.you_give'))}</h4><div class="mk-offer">${offerList(mine.items, mine.coins, mine.view, mine.graded)}</div>${coinRow}${rows}${gRows}${uniqRows(s, mine.uids ?? [], 'data-xu', (on) => (on ? '−' : '+'))}</div>
    <div class="mk-xcol"><h4 class="mk-h">${esc(fill(t('exch.they_give'), { who: who(s, other) }))}</h4><div class="mk-offer">${offerList(theirs.items, theirs.coins, theirs.view, theirs.graded)}</div>
      <p class="mk-status${theyOk ? ' ok' : ''}">${theyOk ? '✓ ' : ''}${status}</p>
      <div class="mk-xact"><button type="button" class="mk-b big buy" data-xok="${esc(x.id)}" data-rev="${x.rev}"${iOk ? ' disabled' : ''}>${esc(t('exch.confirm'))}</button>
      <button type="button" class="mk-b big" data-xno="${esc(x.id)}">${esc(t('exch.cancel'))}</button></div></div>
  </div>`;
}

function familyHtml(game: GameApi): string {
  const s = game.state;
  if (!s.familyMode) return `<p class="mk-note">${esc(t('fam.only_family'))}</p>`;
  const f = s.market.family;
  const canTake = canUseFamilyStore(s, s.activeId, 'take');
  const stored = Object.entries(f.items).filter(([, q]) => q > 0);
  const coins = `<div class="mk-row"><span class="mk-ic">${gi('coins') || '🪙'}</span><span class="mk-nm"><b>${esc(t('fam.coins'))} ${f.coins}</b><small>${s.coins}</small></span>
    <button type="button" class="mk-b buy" data-fp="coins"${s.coins >= 5 ? '' : ' disabled'}>${esc(t('fam.put'))} 5</button>
    <button type="button" class="mk-b sell" data-ft="coins"${canTake && f.coins >= 5 ? '' : ' disabled'}>${esc(t('fam.take'))} 5</button></div>`;
  const inStore = stored.length
    ? stored
        .map(
          ([id, q]) =>
            `<div class="mk-row"><span class="mk-ic">${itemIcon(id)}</span><span class="mk-nm"><b>${esc(nm(id))} ×${q}</b></span><button type="button" class="mk-b sell" data-ft="${esc(id)}"${canTake ? '' : ' disabled'}>${esc(t('fam.take'))}</button></div>`,
        )
        .join('')
    : (f.uniq?.length || (f as { graded?: unknown[] }).graded?.length)
      ? ''
      : `<p class="mk-note">${esc(t('fam.empty'))}</p>`;
  const bag = bagKinds(s)
    .map(
      (k) =>
        `<div class="mk-row"><span class="mk-ic">${itemIcon(k.id)}</span><span class="mk-nm"><b>${esc(nm(k.id))}</b><small>${k.qty}</small></span><button type="button" class="mk-b buy" data-fp="${esc(k.id)}">${esc(t('fam.put'))}</button></div>`,
    )
    .join('');
  // B4: unique instances (grade / condition / maker kept) — one tap moves exactly that item.
  const storedU = (f.uniq ?? [])
    .map((r) => `<div class="mk-row"><span class="mk-ic">${artIcon(r, 32)}</span><span class="mk-nm"><b>${esc(nm(r.id))}</b><small>${gradeChip(r)}${r.dur !== undefined ? ` ${Math.round(r.dur)}/${rowMax(r)}` : ''}</small></span><button type="button" class="mk-b sell" data-ftu="${esc(r.uid!)}"${canTake ? '' : ' disabled'}>${esc(t('fam.take'))}</button></div>`)
    .join('');
  const bagU = uniqRows(s, [], 'data-fpu', () => t('fam.put'));
  // I9b: graded crop stacks (Good / Excellent vegetables) keep their grade in the store
  const gradedRow = (r: { id: string; qty: number; g?: number }, attr: string, label: string, ok: boolean) =>
    `<div class="mk-row"><span class="mk-ic">${itemIcon(r.id)}</span><span class="mk-nm"><b>${esc(nm(r.id))} ×${r.qty}</b><small>${esc(t('items.crop.' + Math.min(2, r.g ?? 0)))}</small></span><button type="button" class="mk-b ${attr === 'data-ftg' ? 'sell' : 'buy'}" ${attr}="${esc(r.id)}|${r.g ?? 0}"${ok ? '' : ' disabled'}>${esc(label)}</button></div>`;
  const storedG = ((f as { graded?: { id: string; qty: number; g?: number }[] }).graded ?? []).map((r) => gradedRow(r, 'data-ftg', t('fam.take'), canTake)).join('');
  const bagG = s.inventory.filter((r) => r.uid === undefined && r.dur === undefined && r.g !== undefined && r.qty > 0).map((r) => gradedRow(r, 'data-fpg', t('fam.put'), true)).join('');
  return `${qtyChips()}<p class="mk-note">${esc(canTake ? t('fam.hint') : t('fam.adults_only'))}</p>${coins}<h4 class="mk-h">${esc(t('fam.stored'))}</h4>${inStore}${storedU}${storedG}<h4 class="mk-h">${esc(t('fam.bag'))}</h4>${bag}${bagU}${bagG}`;
}

export function bindExchange(panel: HTMLElement, game: GameApi, rerender: () => void): void {
  const sheet = panel.querySelector<HTMLElement>('.mk-sheet');
  if (!sheet) return;
  sheet.onclick = (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const d = el.dataset;
    const s = game.state;
    const x = exchangeOf(s, s.activeId);
    if (d.mq) ui.qty = Number(d.mq);
    else if (d.xt) ui.xTab = d.xt as ExchangeTab;
    else if (d.xo) game.command({ type: 'exchangeOpen', with: d.xo, txId: tx(game) });
    else if (d.xi && x) {
      const mine = x.offer[s.activeId] ?? { coins: 0, items: {} };
      const items = { ...mine.items };
      items[d.xi] = Math.max(0, (items[d.xi] ?? 0) + Number(d.d));
      if (!items[d.xi]) delete items[d.xi];
      game.command({ type: 'exchangeOffer', id: x.id, items, coins: mine.coins, uids: mine.uids, graded: mine.graded } as never);
    } else if (d.xg && x) {
      // I9c: a graded stack (Good / Excellent vegetables) in the offer, grade kept
      const mine = x.offer[s.activeId] ?? { coins: 0, items: {} };
      const [id, gs] = d.xg.split('|');
      const g = Number(gs);
      const graded = (mine.graded ?? []).map((e) => ({ ...e }));
      const cur = graded.find((e) => e.id === id && e.g === g);
      if (cur) cur.qty = Math.max(0, cur.qty + Number(d.d));
      else if (Number(d.d) > 0) graded.push({ id: id!, g, qty: 1 });
      game.command({ type: 'exchangeOffer', id: x.id, items: { ...mine.items }, coins: mine.coins, uids: mine.uids, graded: graded.filter((e) => e.qty > 0) } as never);
    } else if (d.xc && x) {
      const mine = x.offer[s.activeId] ?? { coins: 0, items: {} };
      game.command({ type: 'exchangeOffer', id: x.id, items: { ...mine.items }, coins: Math.max(0, mine.coins + Number(d.xc)), uids: mine.uids, graded: mine.graded } as never);
    } else if (d.xu && x) {
      const mine = x.offer[s.activeId] ?? { coins: 0, items: {} };
      const uids = (mine.uids ?? []).filter((u) => u !== d.xu);
      if (Number(d.d) > 0) uids.push(d.xu);
      game.command({ type: 'exchangeOffer', id: x.id, items: { ...mine.items }, coins: mine.coins, uids, graded: mine.graded } as never);
    } else if (d.fpu) game.command({ type: 'familyPut', uid: d.fpu, txId: tx(game) } as never);
    else if (d.ftu) game.command({ type: 'familyTake', uid: d.ftu, txId: tx(game) } as never);
    else if (d.xok) game.command({ type: 'exchangeConfirm', id: d.xok, rev: Number(d.rev) });
    else if (d.xno) game.command({ type: 'exchangeCancel', id: d.xno });
    else if (d.fpg || d.ftg) {
      const [item, gs] = (d.fpg ?? d.ftg)!.split('|');
      const g = Number(gs);
      const from = d.fpg ? s.inventory : ((s.market.family as { graded?: InvStack[] }).graded ?? []);
      const have = from.reduce((a, r) => a + (r.id === item && r.g === g && r.uid === undefined && r.dur === undefined ? r.qty : 0), 0);
      game.command({ type: d.fpg ? 'familyPut' : 'familyTake', item, qty: Math.max(1, Math.min(ui.qty, have)), g, txId: tx(game) } as never);
    } else if (d.fp) game.command(familyCmd('familyPut', d.fp, game));
    else if (d.ft) game.command(familyCmd('familyTake', d.ft, game));
    else return;
    rerender();
  };
}

function familyCmd(type: 'familyPut' | 'familyTake', what: string, game: GameApi) {
  return what === 'coins'
    ? { type, coins: 5, txId: tx(game) }
    : { type, item: what, qty: ui.qty, txId: tx(game) };
}

/** Who this phone's player is in an exchange partner list; used by the toast hint. */
export function marketHint(game: GameApi): boolean {
  return !!marketNear(game.state);
}
