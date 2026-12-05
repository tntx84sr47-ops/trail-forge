/**
 * G14: village work-order board from ITEMS woView (E10). Chip near a village market;
 * list orders (mine / for you / open), post, deliver, cancel, claim box.
 */
import type { Game } from '@shared/types.ts';
import { woView } from '@shared/contracts.ts';
import { villageMarket } from '@shared/market.ts';
import { exchangeHubs, npcMetrics } from '@shared/orderbook.ts';
import { gi } from '../gicon';
import { L, esc, localToast, nameOf, txId } from './text.ts';

export interface BoardUi {
  update(game: Game): void;
}

function nearestVillage(g: Game): string | null {
  const p = g.state.player.position;
  let best: string | null = null;
  let bd = Infinity;
  for (const v of g.state.villages) {
    const m = villageMarket(g.state, v.id);
    if (!m) continue;
    const d = Math.hypot(m.center.x - p.x, m.center.z - p.z);
    if (d <= m.radius + 12 && d < bd) {
      bd = d;
      best = v.id;
    }
  }
  return best;
}

export function mountBoardUi(root: HTMLElement, getGame: () => Game): BoardUi {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-board-chip';
  chip.className = 'tf-board-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-board';
  sheet.className = 'tf-board';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let openV: string | null = null;
  let postItem = 'plank';
  let postQty = 10;
  let postPay = 2;
  let sig = '';

  function close(): void {
    openV = null;
    sheet.hidden = true;
    sig = '';
  }

  chip.addEventListener('click', () => {
    const g = getGame();
    const v = nearestVillage(g);
    if (!v) return;
    openV = v;
    sheet.hidden = false;
    sig = '';
    render(g);
  });

  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-wo]') as HTMLElement | null;
    if (!el || !openV) return;
    const g = getGame();
    const act = el.dataset.wo!;
    if (act === 'x') return close();
    if (act === 'item') {
      postItem = el.dataset.id || postItem;
      sig = '';
      return render(g);
    }
    if (act === 'qty') {
      postQty = Math.max(1, Math.min(99, Number(el.dataset.n) || postQty));
      sig = '';
      return render(g);
    }
    if (act === 'pay') {
      postPay = Math.max(1, Math.min(99, Number(el.dataset.n) || postPay));
      sig = '';
      return render(g);
    }
    if (act === 'post') {
      const ok = g.command({
        type: 'woPost',
        villageId: openV,
        item: postItem,
        qty: postQty,
        pay: postPay,
        txId: txId(g.state.activeId),
      });
      if (!ok) localToast(L('Не удалось вывесить заказ', 'Could not post the work order'));
      sig = '';
      return render(g);
    }
    if (act === 'cancel') {
      g.command({ type: 'woCancel', id: el.dataset.id!, txId: txId(g.state.activeId) });
      sig = '';
      return render(g);
    }
    if (act === 'deliver') {
      const n = Number(el.dataset.n) || 1;
      const ok = g.command({ type: 'woDeliver', id: el.dataset.id!, qty: n, txId: txId(g.state.activeId) });
      if (!ok) localToast(L('Сдать не вышло', 'Delivery failed'));
      sig = '';
      return render(g);
    }
    if (act === 'claim') {
      g.command({ type: 'woClaim', villageId: openV, txId: txId(g.state.activeId) });
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    if (!openV) return;
    if (nearestVillage(g) !== openV) return close();
    const view = woView(g.state, g.state.activeId, openV);
    const vName = g.state.villages.find((x) => x.id === openV)?.name;
    const title = vName ? (vName.ru && L(vName.ru, vName.en)) || openV : openV;
    const hub = exchangeHubs(g.state).includes(openV);
    const npc = hub ? npcMetrics(g.state).filter((m) => m.v === openV) : [];
    const next = JSON.stringify({
      openV,
      postItem,
      postQty,
      postPay,
      coins: g.state.coins,
      orders: view.orders,
      box: view.box,
      uniq: view.uniq,
      npc: npc.map((m) => [m.item, m.buyQty, m.sellQty, m.stockout, m.stock, m.target]),
    });
    if (next === sig) return;
    sig = next;
    const npcStrip =
      npc.length === 0
        ? ''
        : `<div class="tf-board-npc" data-npc-strip="1">${npc
            .map((m) => {
              const want =
                m.buyQty > 0
                  ? `${L('покупает', 'buying')} ≤${m.buyQty}`
                  : m.sellQty > 0
                    ? `${L('продаёт', 'selling')} ≤${m.sellQty}`
                    : L('на цели', 'on target');
              const warn = m.stockout ? ` · ${L('резерв', 'reserve')}` : '';
              return `<span>${gi(m.item)} ${esc(nameOf(m.item))}: ${want}${warn} · ${m.stock}/${m.target}</span>`;
            })
            .join('')}</div>`;
    const orders =
      view.orders.length === 0
        ? `<p class="tf-board-muted">${L('Доски заказов пуста', 'The board is empty')}</p>`
        : view.orders
            .map((o) => {
              const tag = o.mine ? L('ваш', 'yours') : o.forMe ? L('вам', 'for you') : L('открыт', 'open');
              const actions = o.mine
                ? `<button type="button" data-wo="cancel" data-id="${esc(o.id)}">${L('Снять', 'Cancel')}</button>`
                : o.canDeliver > 0
                  ? `<button type="button" data-wo="deliver" data-id="${esc(o.id)}" data-n="${Math.min(o.canDeliver, 5)}">${L('Сдать', 'Deliver')} ×${Math.min(o.canDeliver, 5)}</button>`
                  : o.open
                    ? `<span class="tf-board-muted">${L('нечего сдать', 'nothing to deliver')}</span>`
                    : '';
              return `<div class="tf-board-row" data-order="${esc(o.id)}">
                <div>${gi(o.item)} <b>${esc(nameOf(o.item))}</b> ${o.filled}/${o.qty} · ${o.pay}¢
                  <small>${tag}${o.g ? ` · G≥${o.g}` : ''}</small></div>
                <div class="tf-board-acts">${actions}</div>
              </div>`;
            })
            .join('');
    const boxPlain = Object.entries(view.box)
      .map(([id, n]) => `${gi(id)} ${esc(nameOf(id))} ×${n}`)
      .join(' · ');
    const boxUniq = view.uniq.map((r) => `${gi(r.id)} ${esc(nameOf(r.id))} G${r.g}`).join(' · ');
    const boxN = Object.values(view.box).reduce((a, n) => a + n, 0) + view.uniq.length;
    const items = ['plank', 'wood', 'stone', 'fiber'];
    sheet.innerHTML = `
      <div class="tf-board-head">
        <h3>📋 ${L('Доска заказов', 'Work board')} · ${esc(String(title))}</h3>
        <button type="button" class="tf-board-x" data-wo="x" aria-label="close">✕</button>
      </div>
      <div class="tf-board-scroll">
        ${npcStrip}
        <h4>${L('Заказы', 'Orders')}</h4>
        ${orders}
        <h4>${L('Ваш ящик', 'Your box')}</h4>
        <p>${boxPlain || boxUniq ? [boxPlain, boxUniq].filter(Boolean).join(' · ') : L('пусто', 'empty')}</p>
        <h4>${L('Вывесить', 'Post')}</h4>
        <div class="tf-board-post">
          ${items.map((id) => `<button type="button" class="${postItem === id ? 'on' : ''}" data-wo="item" data-id="${id}">${gi(id)} ${esc(nameOf(id))}</button>`).join('')}
        </div>
        <div class="tf-board-post">
          <span>${L('кол-во', 'qty')}</span>
          ${[5, 10, 20].map((n) => `<button type="button" class="${postQty === n ? 'on' : ''}" data-wo="qty" data-n="${n}">${n}</button>`).join('')}
          <span>${L('цена', 'pay')}</span>
          ${[1, 2, 4].map((n) => `<button type="button" class="${postPay === n ? 'on' : ''}" data-wo="pay" data-n="${n}">${n}</button>`).join('')}
        </div>
        <p class="tf-board-muted">${L('Эскроу', 'Escrow')}: ${postQty * postPay} · ${L('монет', 'coins')} ${g.state.coins}</p>
      </div>
      <div class="tf-board-foot">
        <button type="button" class="tf-board-go" data-wo="post" ${g.state.coins < postQty * postPay ? 'disabled' : ''}>${L('Вывесить', 'Post')}</button>
        <button type="button" class="tf-board-go claim" data-wo="claim" ${boxN <= 0 ? 'disabled' : ''}>${L('Забрать ящик', 'Claim box')}</button>
      </div>`;
  }

  return {
    update(g) {
      const near = nearestVillage(g);
      chip.textContent = L('Доска', 'Board');
      chip.hidden = !(near && sheet.hidden);
      if (!sheet.hidden) {
        if (!openV || nearestVillage(g) !== openV) close();
        else render(g);
      }
    },
  };
}
