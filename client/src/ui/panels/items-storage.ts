/**
 * ITEMS IP2 — «Мои склады / My storage»: where your things are across the villages (shared/storage-view.ts).
 * Chip in the near-action dock when something waits for you in the village you stand in; the sheet also opens from any
 * element with `data-items-storage` (Exchange / Workshop headers). «Забрать здесь» runs the existing claim commands only
 * for the village you stand in; other villages show distance. I-D4a: far boxes offer «Привезти обозом сюда / Send here by
 * freight» (frPostBox: a courier offer, the goods travel in a real bag). Rendering only: the server decides.
 */
import type { Game } from '@shared/types.ts';
import { storageView, type StorageView, type StoreLine, type StoreVillage } from '@shared/storage-view.ts';
import { villageMarket } from '@shared/market.ts';
import { gi } from '../gicon';
import { ensureItemsCss } from './items-art.ts';
import { L, esc, memberName, nameOf, txId } from './text.ts';
import { familyLedger } from '@shared/family-ledger.ts';
import { MEMBER_STORAGE_CSS, memberStorageHtml } from './member-storage.ts'; // ==== LEAD ==== S-3b396b9
import { ITEMS_FIND_CSS, findBoxHtml, findResultsHtml } from './items-find.ts'; // ==== ITEMS ==== I-D8

const CSS = `
#tf-storage[hidden], #tf-store-chip[hidden] { display: none !important; }
#tf-storage { z-index: 60; }
#tf-storage .st-v { padding: 6px 8px; border-radius: 10px; background: rgba(255,255,255,.06); margin-bottom: 6px; }
#tf-storage .st-v.near { border: 1px solid #9ec27a; }
#tf-storage .st-vh { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
#tf-storage .st-vh b { font-size: 16px; }
#tf-storage .st-vh small { opacity: .75; }
#tf-storage .st-vh button { margin-left: auto; min-height: 44px; padding: 4px 14px; border-radius: 10px; border: 1px solid #e6c46e; background: #c4a15a; color: #1b160a; font-weight: 700; }
#tf-storage .st-l { margin: 3px 0; font-size: 14px; line-height: 1.35; }
#tf-storage .st-l i { font-style: normal; opacity: .7; }
#tf-storage .st-kid { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0; }
#tf-storage .st-kid span { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; min-width: 64px; min-height: 64px; border-radius: 14px; background: rgba(255,255,255,.1); font-size: 15px; font-weight: 700; }
#tf-storage .st-kid span .gi, #tf-storage .st-kid span img { width: 36px; height: 36px; font-size: 32px; }
#tf-storage.kid .st-vh button { min-height: 64px; min-width: 140px; font-size: 20px; border-radius: 16px; }
#tf-storage .st-v.horse { border: 1px solid #c9a46a; }
#tf-storage .st-fam { width: 100%; border-collapse: collapse; font-size: 14px; table-layout: auto; }
#tf-storage .st-fam th, #tf-storage .st-fam td { padding: 5px 4px; text-align: right; border-bottom: 1px solid rgba(255,255,255,.1); white-space: nowrap; }
#tf-storage .st-fam th:first-child, #tf-storage .st-fam td:first-child { text-align: left; }
#tf-storage .st-fam tr.me td { color: #f3dc9a; }
#tf-storage .st-fam tr.tot td { font-weight: 700; border-top: 2px solid rgba(255,255,255,.25); }
#tf-storage .tf-site-head .st-tab { min-height: 40px; padding: 2px 12px; border-radius: 10px; border: 1px solid #8fb5d9; background: #2b4a66; color: #f1f6fb; font-weight: 600; margin-left: 4px; margin-right: auto; }
#tf-storage .tf-site-head .st-tab.on { background: #c4a15a; border-color: #e6c46e; color: #1b160a; }
#tf-storage .st-send { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 4px 0; }
#tf-storage .st-send button { min-height: 44px; padding: 4px 12px; border-radius: 10px; border: 1px solid #8fb5d9; background: #2b4a66; color: #f1f6fb; font-weight: 600; font-size: 14px; }
`;

const SRC: Record<StoreLine['src'], [string, string, string]> = {
  workshop: ['🏭', 'Мастерская', 'Workshop'],
  exchange: ['📈', 'Биржа', 'Exchange'],
  gear: ['🗡', 'Биржа: снаряжение', 'Exchange: gear'],
  orders: ['📋', 'Заказы', 'Orders'],
};

const vName = (g: Game, v: string): string => {
  const n = villageMarket(g.state, v)?.name as { ru: string; en: string } | undefined;
  return n ? L(n.ru, n.en) : v;
};
/** Seconds of play time as «2 ч 5 мин» / «2 h 5 min» / «40 с» (freight offers live a day: 86398 s read as noise). */
export const dur = (sec: number): string => {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} ${L('с', 's')}`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h} ${L('ч', 'h')}${m ? ` ${m} ${L('мин', 'min')}` : ''}` : `${m} ${L('мин', 'min')}`;
};
const line = (l: StoreLine): string => `${gi(l.item)} ${esc(nameOf(l.item))} ×${l.qty}${l.g ? ` <i>G${l.g}</i>` : ''}`;

/** I-D4b kid mode: big icon tiles of what waits, one big «Take everything» where you stand — no prices, sources or jobs. */
const tiles = (ls: Array<{ item: string; qty: number }>): string => {
  const sum = new Map<string, number>();
  for (const l of ls) sum.set(l.item, (sum.get(l.item) ?? 0) + l.qty);
  return `<div class="st-kid" data-st-kid="1">${[...sum].map(([item, qty]) => `<span title="${esc(nameOf(item))}">${gi(item)}<b>×${qty}</b></span>`).join('')}</div>`;
};
function kidVillageHtml(g: Game, r: StoreVillage): string {
  if (!r.waiting.length && !r.coins) return '';
  const where = r.near ? '🏠' : r.dist !== null ? `🚶 ${r.dist} ${L('м', 'm')}` : '';
  const take = r.near && r.claims.length ? `<button type="button" data-st="take" data-v="${esc(r.v)}">✋ ${L('Забрать всё', 'Take all')}</button>` : '';
  const ls = r.coins ? [...r.waiting, { item: 'coins', qty: r.coins }] : r.waiting;
  return `<div class="st-v${r.near ? ' near' : ''}" data-st-v="${esc(r.v)}"><div class="st-vh"><b>${esc(vName(g, r.v))}</b><small>${where}</small>${take}</div>${tiles(ls)}</div>`;
}
/** I-D4b: the saddlebag as a small container — open (Take all) when the horse stands next to you, else just where it is. */
function horseHtml(g: Game, v: StorageView): string {
  const b = v.saddlebag;
  if (!b) return '';
  const kid = !!g.state.childMode;
  const where = b.near ? L('рядом', 'next to you') : `${b.dist} ${L('м', 'm')}`;
  const take = b.near ? `<button type="button" data-st="horse">${kid ? '✋ ' : ''}${L('Забрать всё', 'Take all')}</button>` : '';
  const body = kid ? tiles(b.items) : `<p class="st-l" data-st-src="horse">${b.items.map((x) => `${gi(x.item)} ${esc(nameOf(x.item))} ×${x.qty}`).join(' · ')} <i>· ${b.kg}/${b.capKg} ${L('кг', 'kg')}</i></p>`;
  return `<div class="st-v horse${b.near ? ' near' : ''}" data-st-v="horse"><div class="st-vh"><b>🐴 ${L('Переметная сума', 'Saddlebag')}</b><small>${where}</small>${take}</div>${body}</div>`;
}

/** I-D5: the family ledger — per member and total: in hand, boxes, held in escrow, bag, saddlebag (read-only). */
function familyHtml(g: Game): string {
  const f = familyLedger(g.state);
  const n = (x: number | null) => (x === null ? '—' : String(x));
  const tr = (cls: string, who: string, r: { coins: number; boxCoins: number; held: number; worth: number; bag: number; gear: number; boxes: number; onSale: number; jobs: number; saddlebag: number | null }) =>
    `<tr class="${cls}"><td>${who}</td><td>${r.coins}</td><td>${r.boxCoins}</td><td>${r.held}</td><td><b>${r.worth}</b></td><td>${r.bag}${r.gear ? ` +${r.gear}🗡` : ''}</td><td>${r.boxes}</td><td>${r.onSale}</td><td>${n(r.saddlebag)}</td><td>${r.jobs}</td></tr>`;
  const th = (ico: string, ru: string, en: string) => `<th title="${L(ru, en)}">${ico}</th>`;
  const head = `<tr><th>${L('Кто', 'Who')}</th>${th('🪙', 'в руках', 'in hand')}${th('📦🪙', 'монеты в ящиках', 'coins in boxes')}${th('🔒', 'в залоге', 'held')}${th('Σ🪙', 'всего монет', 'total coins')}${th('🎒', 'в сумке', 'bag')}${th('📦', 'ждёт в ящиках', 'waiting in boxes')}${th('🏷', 'на продаже', 'on sale')}${th('🐴', 'переметная сума', 'saddlebag')}${th('⚙️', 'работы', 'jobs')}</tr>`;
  const rows = f.rows.map((r) => tr(r.me ? 'me' : '', `${r.child ? '🧒' : '🧑'} ${esc(memberName(g.state, r.pid))}${r.online ? '' : ' 💤'}`, r).replace('<tr ', `<tr data-st="who" data-pid="${esc(r.pid)}" `)).join(''); // ==== LEAD ==== S-3b396b9 a tap opens that member's list
  const tot = f.rows.length > 1 ? tr('tot', L('Семья', 'Family'), f.total) : '';
  return `<div class="tf-site-scroll" data-st-fam="1"><table class="st-fam">${head}${rows}${tot}</table>
    <p class="tf-site-muted">${L('🪙 в руках · 📦🪙 монеты в ящиках деревень · 🔒 в заявках и оплате обозов · Σ🪙 всего · 🎒 сумка (+🗡 снаряжение) · 📦 ждёт в ящиках · 🏷 на продаже · 🐴 переметная сума · ⚙️ работы в мастерских', '🪙 in hand · 📦🪙 coins in village boxes · 🔒 held for buy orders and freight pay · Σ🪙 total · 🎒 bag (+🗡 gear) · 📦 waiting in boxes · 🏷 on sale · 🐴 saddlebag · ⚙️ workshop jobs')}</p></div>`;
}

function villageHtml(g: Game, r: StoreVillage): string {
  if (g.state.childMode) return kidVillageHtml(g, r);
  const where = r.near ? L('вы здесь', 'you are here') : r.dist !== null ? `${r.dist} ${L('м', 'm')}` : '';
  const take = r.near && r.claims.length ? `<button type="button" data-st="take" data-v="${esc(r.v)}">${L('Забрать здесь', 'Take here')}</button>` : '';
  const out: string[] = [];
  for (const src of Object.keys(SRC) as StoreLine['src'][]) {
    const ls = r.waiting.filter((l) => l.src === src);
    if (!ls.length && !(src === 'orders' && r.coins)) continue;
    const parts = ls.map(line);
    if (src === 'orders' && r.coins) parts.push(`🪙 ${r.coins}`);
    out.push(`<p class="st-l" data-st-src="${src}">${SRC[src][0]} <i>${L(SRC[src][1], SRC[src][2])}:</i> ${parts.join(' · ')}</p>`);
  }
  for (const j of r.jobs)
    out.push(`<p class="st-l" data-st-job="1">⚙️ <i>${L('В работе', 'Working')}:</i> ${j.done}/${j.units} · ~${dur(j.eta)}</p>`);
  if (r.onSale.length)
    out.push(`<p class="st-l" data-st-sale="1">🏷 <i>${L('На продаже', 'On sale')}:</i> ${r.onSale.map((o) => `${gi(o.item)} ×${o.qty} @${o.price}${o.g ? ` G${o.g}` : ''}`).join(' · ')}</p>`);
  if (r.buying.length)
    out.push(`<p class="st-l" data-st-buy="1">🛒 <i>${L('Покупаю', 'Buying')}:</i> ${r.buying.map((o) => `${gi(o.item)} ×${o.qty} @${o.price} (🪙 ${o.coins})`).join(' · ')}</p>`);
  // I-D4a: a courier brings the goods from this far box to the village I stand in (they travel in a real bag)
  if (r.send?.length)
    out.push(`<div class="st-send" data-st-sendrow="1">🛒 <i>${L('Привезти обозом сюда', 'Send here by freight')}:</i> ${r.send
      .map((x) => `<button type="button" data-st="send" data-v="${esc(r.v)}" data-i="${esc(x.item)}">${gi(x.item)} ×${x.qty} · 🪙 ${x.pay}</button>`)
      .join('')}</div>`);
  return `<div class="st-v${r.near ? ' near' : ''}" data-st-v="${esc(r.v)}"><div class="st-vh"><b>${esc(vName(g, r.v))}</b><small>${where}</small>${take}</div>${out.join('')}</div>`;
}

function freightHtml(g: Game, v: StorageView): string {
  if (!v.freight.length) return '';
  const rows = v.freight
    .map((f) => {
      const role = f.role === 'carrying' ? L('везу', 'carrying') : f.taken ? L('в пути', 'on the road') : L('ждёт возчика', 'waiting for a hauler');
      return `<p class="st-l" data-st-fr="${esc(f.id)}">🛒 ${gi(f.item)} ×${f.qty} · ${esc(vName(g, f.from))} → ${esc(vName(g, f.dest))} · <i>${role}</i> · ${dur(f.left)}</p>`;
    })
    .join('');
  return `<h4>${L('Грузы', 'Freight')}</h4>${rows}`;
}

/** Items waiting for the member in the village they stand in (the chip count). */
export function waitingHere(v: StorageView): number {
  const r = v.villages.find((x) => x.near);
  return r ? r.waiting.reduce((a, l) => a + l.qty, 0) + (r.coins ? 1 : 0) : 0;
}

export function mountStorage(root: HTMLElement, getGame: () => Game): { update(g: Game): void; open(): void } {
  ensureItemsCss('items-storage-css', CSS);
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-store-chip';
  chip.className = 'tf-site-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-storage';
  sheet.className = 'tf-site';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);
  let sig = '';
  let tick = 0;
  let fam = false; // I-D5: family ledger tab
  let who = ''; // ==== LEAD ==== S-3b396b9 member whose things are shown
  let q = ''; // ==== ITEMS ==== I-D8 «find an item» query
  { const st = document.createElement('style'); st.textContent = ITEMS_FIND_CSS; document.head.append(st); } // ==== ITEMS ==== I-D8
  { const st = document.createElement('style'); st.textContent = MEMBER_STORAGE_CSS; document.head.append(st); } // ==== LEAD ====

  const open = () => {
    sheet.hidden = false;
    sig = '';
    render(getGame());
  };
  chip.addEventListener('click', open);
  // open from anywhere (Exchange / Workshop headers carry data-items-storage)
  document.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement | null)?.closest?.('[data-items-storage]');
    if (el) open();
  });
  sheet.addEventListener('input', (ev) => { // ==== ITEMS ==== I-D8
    const el = ev.target as HTMLInputElement;
    if (!el.matches?.('[data-st-find]')) return;
    q = el.value;
    const out = sheet.querySelector('[data-st-find-out]');
    if (out) out.innerHTML = findResultsHtml(getGame(), q); // results only; the next render rebuilds and gives focus back
  });
  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-st]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    if (el.dataset.st === 'x') {
      sheet.hidden = true;
      return;
    }
    if (el.dataset.st === 'take') {
      const r = storageView(g.state, g.state.activeId).villages.find((x) => x.v === el.dataset.v && x.near);
      for (const c of r?.claims ?? []) g.command({ ...c.cmd, txId: txId(g.state.activeId) } as never);
    }
    if (el.dataset.st === 'fam') { fam = !fam; who = ''; } // ==== LEAD ==== (who reset)
    if (el.dataset.st === 'who') who = el.dataset.pid ?? ''; // ==== LEAD ==== S-3b396b9
    if (el.dataset.st === 'horse') {
      const b = storageView(g.state, g.state.activeId).saddlebag;
      if (b?.near) for (const x of b.items) g.command({ type: 'horseBagTake', item: x.item, qty: x.qty } as never);
    }
    if (el.dataset.st === 'send') {
      const r = storageView(g.state, g.state.activeId).villages.find((x) => x.v === el.dataset.v);
      const x = r?.send?.find((y) => y.item === el.dataset.i);
      if (x) g.command({ type: 'frPostBox', from: r!.v, dest: x.dest, item: x.item, qty: x.qty, pay: x.pay, txId: txId(g.state.activeId) } as never);
    }
    sig = '';
    render(g);
  });

  function render(g: Game): void {
    const v = storageView(g.state, g.state.activeId);
    const showFam = fam && !g.state.childMode;
    const whoHtml = showFam && who ? memberStorageHtml(g, who) : ''; // ==== LEAD ==== S-3b396b9
    const next = JSON.stringify([v, L('ru', 'en'), !!g.state.childMode, showFam, showFam ? familyLedger(g.state) : 0, whoHtml, showFam && !who ? findResultsHtml(g, q) : 0 /* ==== ITEMS ==== I-D8 */]);
    if (next === sig) return;
    sig = next;
    sheet.classList.toggle('kid', !!g.state.childMode);
    const fi = document.activeElement as HTMLInputElement | null; // ==== ITEMS ==== I-D8 keep typing focus across the rebuild
    const keep = fi?.matches?.('[data-st-find]') ? [fi.selectionStart ?? q.length, fi.selectionEnd ?? q.length] : null;
    const kid = !!g.state.childMode;
    const body = v.villages.length || v.freight.length || v.saddlebag ? horseHtml(g, v) + v.villages.map((r) => villageHtml(g, r)).join('') + (kid ? '' : freightHtml(g, v)) : `<p class="tf-site-muted">${L('Пока нигде ничего не лежит.', 'Nothing is stored anywhere yet.')}</p>`;
    sheet.innerHTML = `
      <div class="tf-site-head">
        <h3>📦 ${L('Мои склады', 'My storage')}</h3>
        <span>${L('ждёт', 'waiting')} ${v.totals.waiting}${v.totals.coins ? ` · 🪙 ${v.totals.coins}` : ''}</span>
        ${g.state.childMode ? '' : `<button type="button" class="st-tab${showFam ? ' on' : ''}" data-st="fam">👪 ${L('Семья', 'Family')}</button>`}
        <button type="button" class="tf-site-x" data-items-board="1" aria-label="${L('Производство', 'Production')}">📋</button>
        <button type="button" class="tf-site-x" data-st="x" aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      ${showFam ? whoHtml || findBoxHtml(g, q) + familyHtml(g) /* ==== LEAD ==== S-3b396b9 / ITEMS I-D8 */ : `<div class="tf-site-scroll">${body}</div>`}
      <p class="tf-site-muted">${L('Забрать можно только в той деревне, где лежит.', 'You can take things only in the village where they are.')}</p>`;
    if (keep) { const ni = sheet.querySelector('[data-st-find]') as HTMLInputElement | null; if (ni) { ni.focus(); ni.setSelectionRange(keep[0]!, keep[1]!); } } // ==== ITEMS ==== I-D8
  }

  return {
    open,
    update(g: Game) {
      if (sheet.hidden && tick++ % 15) return; // the chip count does not need every frame
      const n = sheet.hidden ? waitingHere(storageView(g.state, g.state.activeId)) : 0;
      chip.textContent = `📦 ${L('Забрать', 'Take')} ${n}`;
      chip.hidden = !(n > 0 && sheet.hidden);
      const dock = document.getElementById('tf-near-dock');
      if (dock && chip.parentElement !== dock) {
        dock.appendChild(chip);
        chip.classList.add('tf-near-dock-chip');
      }
      if (!sheet.hidden) render(g);
    },
  };
}
