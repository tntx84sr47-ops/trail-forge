/**
 * ITEMS IP2 — «Мои склады / My storage»: where your things are across the villages (shared/storage-view.ts).
 * Chip in the near-action dock when something waits for you in the village you stand in; the sheet also opens from any
 * element with `data-items-storage` (Exchange / Workshop headers). «Забрать здесь» runs the existing claim commands only
 * for the village you stand in; other villages show distance. Rendering only: the server decides.
 */
import type { Game } from '@shared/types.ts';
import { storageView, type StorageView, type StoreLine, type StoreVillage } from '@shared/storage-view.ts';
import { villageMarket } from '@shared/market.ts';
import { gi } from '../gicon';
import { ensureItemsCss } from './items-art.ts';
import { L, esc, nameOf, txId } from './text.ts';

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
const line = (l: StoreLine): string => `${gi(l.item)} ${esc(nameOf(l.item))} ×${l.qty}${l.g ? ` <i>G${l.g}</i>` : ''}`;

function villageHtml(g: Game, r: StoreVillage): string {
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
    out.push(`<p class="st-l" data-st-job="1">⚙️ <i>${L('В работе', 'Working')}:</i> ${j.done}/${j.units} · ~${j.eta} ${L('с', 's')}</p>`);
  if (r.onSale.length)
    out.push(`<p class="st-l" data-st-sale="1">🏷 <i>${L('На продаже', 'On sale')}:</i> ${r.onSale.map((o) => `${gi(o.item)} ×${o.qty} @${o.price}${o.g ? ` G${o.g}` : ''}`).join(' · ')}</p>`);
  if (r.buying.length)
    out.push(`<p class="st-l" data-st-buy="1">🛒 <i>${L('Покупаю', 'Buying')}:</i> ${r.buying.map((o) => `${gi(o.item)} ×${o.qty} @${o.price} (🪙 ${o.coins})`).join(' · ')}</p>`);
  return `<div class="st-v${r.near ? ' near' : ''}" data-st-v="${esc(r.v)}"><div class="st-vh"><b>${esc(vName(g, r.v))}</b><small>${where}</small>${take}</div>${out.join('')}</div>`;
}

function freightHtml(g: Game, v: StorageView): string {
  if (!v.freight.length) return '';
  const rows = v.freight
    .map((f) => {
      const role = f.role === 'carrying' ? L('везу', 'carrying') : f.taken ? L('в пути', 'on the road') : L('ждёт возчика', 'waiting for a hauler');
      return `<p class="st-l" data-st-fr="${esc(f.id)}">🛒 ${gi(f.item)} ×${f.qty} · ${esc(vName(g, f.from))} → ${esc(vName(g, f.dest))} · <i>${role}</i> · ${f.left} ${L('с', 's')}</p>`;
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
    sig = '';
    render(g);
  });

  function render(g: Game): void {
    const v = storageView(g.state, g.state.activeId);
    const next = JSON.stringify([v, L('ru', 'en')]);
    if (next === sig) return;
    sig = next;
    const body = v.villages.length || v.freight.length ? v.villages.map((r) => villageHtml(g, r)).join('') + freightHtml(g, v) : `<p class="tf-site-muted">${L('Пока нигде ничего не лежит.', 'Nothing is stored anywhere yet.')}</p>`;
    sheet.innerHTML = `
      <div class="tf-site-head">
        <h3>📦 ${L('Мои склады', 'My storage')}</h3>
        <span>${L('ждёт', 'waiting')} ${v.totals.waiting}${v.totals.coins ? ` · 🪙 ${v.totals.coins}` : ''}</span>
        <button type="button" class="tf-site-x" data-st="x" aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="tf-site-scroll">${body}</div>
      <p class="tf-site-muted">${L('Забрать можно только в той деревне, где лежит.', 'You can take things only in the village where they are.')}</p>`;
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
