/**
 * G18: wandering trader price meter — traderPriceMul / traderQuote / sellToTrader (ITEMS E12b).
 * Chip when a trader is within 8 m; sheet shows live % and recovery hint, Sell ×qty.
 */
import type { Game } from '@shared/types.ts';
import { traderPriceMul, traderQuote, traderSat, TRADER_RECOVER_SEC } from '@shared/economy.ts';
import { traderWish } from '@shared/trade-route.ts';
import { gi } from '../gicon';
import { L, esc, localToast, nameOf } from './text.ts';

const REACH = 8;
const GOODS = ['wood', 'stone', 'fiber', 'hide', 'meat', 'scrap', 'plank'] as const;

export interface TraderUi {
  update(game: Game): void;
}

function nearTrader(g: Game) {
  const p = g.state.player.position;
  return g.state.npcs.find((n) => n.role === 'trader' && Math.hypot(n.x - p.x, n.z - p.z) < REACH) ?? null;
}

function bagQty(g: Game, id: string): number {
  return g.state.inventory.filter((r) => r.id === id && !r.uid).reduce((a, r) => a + r.qty, 0);
}

export function mountTraderUi(root: HTMLElement, getGame: () => Game): TraderUi {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-trader-chip';
  chip.className = 'tf-trader-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-trader';
  sheet.className = 'tf-trader';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let open = false;
  let qty = 10;
  let sig = '';

  const close = () => {
    open = false;
    sheet.hidden = true;
    sig = '';
  };

  chip.addEventListener('click', () => {
    open = true;
    sheet.hidden = false;
    sig = '';
    render(getGame());
  });

  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-tr]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const act = el.dataset.tr!;
    if (act === 'x') return close();
    if (act === 'qty') {
      qty = Math.max(1, Math.min(50, Number(el.dataset.n) || qty));
      sig = '';
      return render(g);
    }
    if (act === 'sell') {
      const item = el.dataset.item!;
      const n = Math.max(1, Number(el.dataset.n) || qty);
      const before = g.state.coins;
      const ok = g.command({ type: 'sellToTrader', item, qty: n });
      if (!ok || g.state.coins === before) localToast(L('Торговец не взял', 'Trader refused'));
      else localToast(L(`+${g.state.coins - before} монет`, `+${g.state.coins - before} coins`));
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    if (!open) return;
    const trader = nearTrader(g);
    if (!trader) return close();
    const day = Math.floor(g.state.simTime / 120);
    const wish = traderWish(trader.id, day);
    const rows = GOODS.map((id) => {
      const have = bagQty(g, id);
      const n = Math.min(qty, have);
      const mul = traderPriceMul(g.state, id);
      const pct = Math.round(mul * 100);
      const pay = n > 0 ? traderQuote(g.state, id, n, wish === id ? n : 0) : 0;
      const sat = traderSat(g.state, id);
      const recoverMin = sat > 0.5 ? Math.ceil((TRADER_RECOVER_SEC * Math.log(sat / 0.5)) / 60) : 0;
      return { id, have, n, pct, pay, recoverMin, wish: wish === id };
    });
    const next = JSON.stringify({
      tid: trader.id,
      qty,
      coins: g.state.coins,
      rows: rows.map((r) => [r.id, r.have, r.pct, r.pay, r.recoverMin]),
      wish,
    });
    if (next === sig) return;
    sig = next;

    const list = rows
      .map((r) => {
        const meter = `<span class="tf-trader-meter" data-mul="${r.pct}" title="${r.pct}%"><i style="width:${r.pct}%"></i><em>${r.pct}%</em></span>`;
        const recover =
          r.pct < 100
            ? `<small class="tf-trader-rec">${L('восст.', 'rec.')} ~${Math.max(1, r.recoverMin)} ${L('мин', 'min')}</small>`
            : `<small class="tf-trader-rec">${L('свежая цена', 'fresh price')}</small>`;
        return `<div class="tf-trader-row" data-item="${esc(r.id)}">
          <span>${gi(r.id)} <b>${esc(nameOf(r.id))}${r.wish ? ' ★' : ''}</b> · ${r.have}</span>
          ${meter}${recover}
          <button type="button" data-tr="sell" data-item="${esc(r.id)}" data-n="${r.n}" ${r.n > 0 && r.pay > 0 ? '' : 'disabled'}>
            ${L('Продать', 'Sell')} ×${r.n || qty}<br><small>${r.pay > 0 ? `+${r.pay}` : '—'}</small>
          </button>
        </div>`;
      })
      .join('');

    sheet.innerHTML = `
      <div class="tf-trader-head">
        <h3>🪙 ${L('Торговец', 'Trader')}</h3>
        <span>${L('цена сейчас', 'price now')}</span>
        <button type="button" class="tf-trader-x" data-tr="x" aria-label="close">✕</button>
      </div>
      <div class="tf-trader-scroll">
        <p class="tf-trader-note">${L(
          'Чем больше продали недавно — тем ниже цена. Со временем восстанавливается.',
          'Recent sales lower the price. It recovers over play time.',
        )}</p>
        <div class="tf-trader-row">
          <span>${L('кол-во', 'qty')}</span>
          ${[1, 10, 30].map((n) => `<button type="button" class="${qty === n ? 'on' : ''}" data-tr="qty" data-n="${n}">${n}</button>`).join('')}
        </div>
        ${list}
      </div>`;
  }

  return {
    update(g) {
      const trader = nearTrader(g);
      const show = !!trader;
      if (trader) {
        const sample = GOODS.map((id) => ({ id, mul: traderPriceMul(g.state, id), sat: traderSat(g.state, id) }));
        const worst = sample.reduce((a, b) => (b.mul < a.mul ? b : a));
        const pct = Math.round(worst.mul * 100);
        const recoverMin =
          worst.sat > 0.5 ? Math.ceil((TRADER_RECOVER_SEC * Math.log(worst.sat / 0.5)) / 60) : 0;
        chip.dataset.mul = String(pct);
        chip.dataset.rec = recoverMin > 0 ? String(Math.max(1, recoverMin)) : '';
        chip.textContent =
          recoverMin > 0
            ? L(`Торговец ${pct}% · ~${Math.max(1, recoverMin)} мин`, `Trader ${pct}% · ~${Math.max(1, recoverMin)} min`)
            : L(`Торговец ${pct}%`, `Trader ${pct}%`);
      } else {
        chip.dataset.mul = '';
        chip.dataset.rec = '';
      }
      chip.hidden = !(show && sheet.hidden);
      if (open) {
        if (!trader) close();
        else render(g);
      }
    },
  };
}
