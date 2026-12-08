/**
 * G14: village work-order board from ITEMS woView (E10). Chip near a village market;
 * list orders (mine / for you / open), post, deliver, cancel, claim box.
 * G100: freight tab from ITEMS frView (E11) — offers / carrying / posted + frQuote post form.
 */
import type { Game } from '@shared/types.ts';
import { woView } from '@shared/contracts.ts';
import { frQuote, frView } from '@shared/freight.ts';
import { villageMarket } from '@shared/market.ts';
import { exchangeHubs, npcMetrics } from '@shared/orderbook.ts';
import { CART_CAPACITY, CART_REACH, cargoCount } from '@shared/trade-route.ts';
import { gi } from '../gicon';
import { L, esc, localToast, nameOf, txId } from './text.ts';
import { needsBody, needsClick, needsSig, openNeeds } from './needs-ui.ts'; // ==== LEAD ==== G-4

/** Family cart next to the player with room for `need` more units (E11b). */
function cartCanTake(g: Game, need: number): boolean {
  const c = g.state.cart;
  if (!c || !(need > 0)) return false;
  const p = g.state.player.position;
  if (Math.hypot(c.x - p.x, c.z - p.z) > CART_REACH) return false;
  return CART_CAPACITY - cargoCount(c) >= need;
}

export interface BoardUi {
  update(game: Game): void;
}

type BoardTab = 'needs' | 'orders' | 'freight'; // ==== LEAD ==== G-4 'needs'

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

function vLabel(g: Game, id: string): string {
  const v = g.state.villages.find((x) => x.id === id);
  if (!v) return id;
  return (v.name.ru && L(v.name.ru, v.name.en)) || id;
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
  let tab: BoardTab = 'orders';
  let postItem = 'plank';
  let postQty = 10;
  let postPay = 2;
  let frItem = 'wood';
  let frQty = 30;
  let frDest = '';
  let frPay = 0;
  let frCol = 0;
  let sig = '';

  function close(): void {
    openV = null;
    sheet.hidden = true;
    sig = '';
  }

  function syncFrQuote(g: Game): void {
    if (!openV || !frDest || frDest === openV) {
      frPay = 0;
      frCol = 0;
      return;
    }
    const q = frQuote(g.state, openV, frDest, frItem, frQty);
    if (!q) {
      frPay = 0;
      frCol = 0;
      return;
    }
    frPay = q.pay;
    frCol = q.col;
  }

  function qDur(g: Game): number | undefined {
    if (!openV || !frDest) return undefined;
    return frQuote(g.state, openV, frDest, frItem, frQty)?.dur;
  }

  chip.addEventListener('click', () => {
    const g = getGame();
    const v = nearestVillage(g);
    if (!v) return;
    openV = v;
    sheet.hidden = false;
    sig = '';
    const other = g.state.villages.find((x) => x.id !== v)?.id ?? '';
    if (!frDest || frDest === v) frDest = other;
    syncFrQuote(g);
    render(g);
  });

  sheet.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-wo],[data-fr],[data-bt],[data-nd]') as HTMLElement | null;
    if (!el || !openV) return;
    const g = getGame();
    if (el.dataset.nd) { // ==== LEAD ==== G-4 Needs tab
      if (el.dataset.nd === 'x') return close();
      needsClick(g, el, openV);
      sig = '';
      return render(g);
    }

    if (el.dataset.bt) {
      tab = el.dataset.bt as BoardTab;
      sig = '';
      return render(g);
    }

    if (el.dataset.fr) {
      const act = el.dataset.fr!;
      if (act === 'x') return close();
      if (act === 'item') {
        frItem = el.dataset.id || frItem;
        syncFrQuote(g);
        sig = '';
        return render(g);
      }
      if (act === 'qty') {
        frQty = Math.max(1, Math.min(99, Number(el.dataset.n) || frQty));
        syncFrQuote(g);
        sig = '';
        return render(g);
      }
      if (act === 'dest') {
        frDest = el.dataset.id || frDest;
        syncFrQuote(g);
        sig = '';
        return render(g);
      }
      if (act === 'post') {
        syncFrQuote(g);
        if (!frDest || frPay < 1) {
          localToast(L('Выбери другую деревню', 'Pick another village'));
          return;
        }
        const ok = g.command({
          type: 'frPost',
          from: openV,
          dest: frDest,
          item: frItem,
          qty: frQty,
          pay: frPay,
          col: frCol,
          dur: qDur(g),
          txId: txId(g.state.activeId),
        });
        if (!ok) localToast(L('Не удалось выставить груз', 'Could not post the freight'));
        sig = '';
        return render(g);
      }
      if (act === 'take' || act === 'takeCart') {
        const ok = g.command({
          type: 'frAccept',
          id: el.dataset.id!,
          cart: act === 'takeCart' || undefined,
          txId: txId(g.state.activeId),
        });
        if (!ok) localToast(L('Взять груз не вышло', 'Could not take the freight'));
        sig = '';
        return render(g);
      }
      if (act === 'deliver') {
        const ok = g.command({ type: 'frDeliver', id: el.dataset.id!, txId: txId(g.state.activeId) });
        if (!ok) localToast(L('Сдать груз не вышло', 'Could not deliver the freight'));
        sig = '';
        return render(g);
      }
      if (act === 'cancel') {
        g.command({ type: 'frCancel', id: el.dataset.id!, txId: txId(g.state.activeId) });
        sig = '';
        return render(g);
      }
      return;
    }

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

  function tabsHtml(): string {
    return `<div class="tf-board-tabs">
      <button type="button" class="${tab === 'needs' ? 'on' : ''}" data-bt="needs">${L('Нужды', 'Needs')}${openNeeds(getGame(), openV)}</button>
      <button type="button" class="${tab === 'orders' ? 'on' : ''}" data-bt="orders">${L('Заказы', 'Orders')}</button>
      <button type="button" class="${tab === 'freight' ? 'on' : ''}" data-bt="freight">${L('Груз', 'Freight')}</button>
    </div>`;
  }

  function renderOrders(g: Game): { scroll: string; foot: string } {
    const view = woView(g.state, g.state.activeId, openV!);
    const hub = exchangeHubs(g.state).includes(openV!);
    const npc = hub ? npcMetrics(g.state).filter((m) => m.v === openV) : [];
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
    return {
      scroll: `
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
      <p class="tf-board-muted">${L('Эскроу', 'Escrow')}: ${postQty * postPay} · ${L('монет', 'coins')} ${g.state.coins}</p>`,
      foot: `<div class="tf-board-foot">
        <button type="button" class="tf-board-go" data-wo="post" ${g.state.coins < postQty * postPay ? 'disabled' : ''}>${L('Вывесить', 'Post')}</button>
        <button type="button" class="tf-board-go claim" data-wo="claim" ${boxN <= 0 ? 'disabled' : ''}>${L('Забрать ящик', 'Claim box')}</button>
      </div>`,
    };
  }

  function renderFreight(g: Game): { scroll: string; foot: string } {
    syncFrQuote(g);
    const view = frView(g.state, g.state.activeId, openV!);
    const q = openV && frDest ? frQuote(g.state, openV, frDest, frItem, frQty) : null;
    const offerRows =
      view.offers.length === 0
        ? `<p class="tf-board-muted">${L('Нет грузов здесь', 'No freights here')}</p>`
        : view.offers
            .map((o) => {
              const tag = o.forMe ? L('вам', 'for you') : L('открыт', 'open');
              const cartOk = o.canTake && cartCanTake(g, o.qty);
              const act = o.canTake
                ? `<button type="button" data-fr="take" data-id="${esc(o.id)}">${L('Взять', 'Take')}${o.col ? ` · ${o.col}¢` : ''}</button>${
                    cartOk
                      ? `<button type="button" data-fr="takeCart" data-id="${esc(o.id)}">${L('На телегу', 'Take onto cart')}${o.col ? ` · ${o.col}¢` : ''}</button>`
                      : ''
                  }`
                : `<span class="tf-board-muted">${o.mine ? L('ваш пост', 'your post') : L('нужен залог', 'need deposit')}</span>`;
              return `<div class="tf-board-row" data-fr-row="${esc(o.id)}">
                <div>${gi(o.item)} <b>${esc(nameOf(o.item))}</b> ×${o.qty} → ${esc(vLabel(g, o.dest))} · ${o.pay}¢
                  <small>${tag} · ${Math.ceil(o.left / 60)} ${L('мин', 'min')}</small></div>
                <div class="tf-board-acts">${act}</div>
              </div>`;
            })
            .join('');
    const carryRows =
      view.carrying.length === 0
        ? ''
        : `<h4>${L('Несу', 'Carrying')}</h4>${view.carrying
            .map((o) => {
              const act = o.canDeliver
                ? `<button type="button" data-fr="deliver" data-id="${esc(o.id)}">${L('Сдать здесь', 'Deliver here')}</button>`
                : `<span class="tf-board-muted">${L('иди в', 'go to')} ${esc(vLabel(g, o.dest))}</span>`;
              return `<div class="tf-board-row"><div>${gi(o.item)} <b>${esc(nameOf(o.item))}</b> ×${o.qty} → ${esc(vLabel(g, o.dest))}
                <small>${Math.ceil(o.left / 60)} ${L('мин', 'min')}</small></div><div class="tf-board-acts">${act}</div></div>`;
            })
            .join('')}`;
    const postedRows =
      view.posted.length === 0
        ? ''
        : `<h4>${L('Мои грузы', 'My freights')}</h4>${view.posted
            .map((o) => {
              const st = o.taken ? L('в пути', 'on the road') : L('ждёт', 'waiting');
              const act = !o.taken
                ? `<button type="button" data-fr="cancel" data-id="${esc(o.id)}">${L('Снять', 'Cancel')}</button>`
                : `<span class="tf-board-muted">${st}</span>`;
              return `<div class="tf-board-row"><div>${gi(o.item)} <b>${esc(nameOf(o.item))}</b> ×${o.qty} → ${esc(vLabel(g, o.dest))} · ${o.pay}¢
                <small>${st}</small></div><div class="tf-board-acts">${act}</div></div>`;
            })
            .join('')}`;
    const items = ['wood', 'stone', 'fiber', 'plank'];
    const dests = g.state.villages.filter((v) => v.id !== openV);
    const bag = g.state.inventory.find((i) => i.id === frItem)?.qty ?? 0;
    const canPost = !!q && frPay >= 1 && g.state.coins >= frPay && bag >= frQty;
    return {
      scroll: `
      <h4>${L('Грузы здесь', 'Freights here')}</h4>
      ${offerRows}
      ${carryRows}
      ${postedRows}
      <h4>${L('Выставить груз', 'Post freight')}</h4>
      <div class="tf-board-post">
        ${items.map((id) => `<button type="button" class="${frItem === id ? 'on' : ''}" data-fr="item" data-id="${id}">${gi(id)} ${esc(nameOf(id))}</button>`).join('')}
      </div>
      <div class="tf-board-post">
        <span>${L('кол-во', 'qty')}</span>
        ${[10, 30, 50].map((n) => `<button type="button" class="${frQty === n ? 'on' : ''}" data-fr="qty" data-n="${n}">${n}</button>`).join('')}
      </div>
      <div class="tf-board-post">
        <span>${L('куда', 'to')}</span>
        ${dests
          .map(
            (v) =>
              `<button type="button" class="${frDest === v.id ? 'on' : ''}" data-fr="dest" data-id="${esc(v.id)}">${esc(vLabel(g, v.id))}</button>`,
          )
          .join('')}
      </div>
      <p class="tf-board-muted" data-fr-quote="1">${
        q
          ? `${L('дорога', 'road')} ${q.m} ${L('м', 'm')} · ~${Math.round(q.dur / 60)} ${L('мин', 'min')} · ${L('оплата', 'pay')} ${frPay}¢ · ${L('залог', 'deposit')} ${frCol}¢ · ${L('в сумке', 'in bag')} ${bag}`
          : L('Выбери пункт назначения', 'Pick a destination')
      } · ${L('монет', 'coins')} ${g.state.coins}</p>`,
      foot: `<div class="tf-board-foot">
        <button type="button" class="tf-board-go" data-fr="post" ${canPost ? '' : 'disabled'}>${L('Выставить груз', 'Post freight')}</button>
      </div>`,
    };
  }

  function render(g: Game): void {
    if (!openV) return;
    if (nearestVillage(g) !== openV) return close();
    const view = woView(g.state, g.state.activeId, openV);
    const fr = frView(g.state, g.state.activeId, openV);
    const vName = g.state.villages.find((x) => x.id === openV)?.name;
    const title = vName ? (vName.ru && L(vName.ru, vName.en)) || openV : openV;
    const hub = exchangeHubs(g.state).includes(openV);
    const npc = hub ? npcMetrics(g.state).filter((m) => m.v === openV) : [];
    const cart = g.state.cart;
    const cartNear =
      !!cart && Math.hypot(cart.x - g.state.player.position.x, cart.z - g.state.player.position.z) <= CART_REACH;
    const next = JSON.stringify({
      openV,
      tab,
      postItem,
      postQty,
      postPay,
      frItem,
      frQty,
      frDest,
      frPay,
      frCol,
      coins: g.state.coins,
      orders: view.orders,
      box: view.box,
      uniq: view.uniq,
      frOffers: fr.offers,
      frCarry: fr.carrying,
      frPosted: fr.posted,
      cartNear,
      cartFree: cartNear ? CART_CAPACITY - cargoCount(cart!) : 0,
      npc: npc.map((m) => [m.item, m.buyQty, m.sellQty, m.stockout, m.stock, m.target]),
      needs: tab === 'needs' ? needsSig(g, openV) : '', // ==== LEAD ==== G-4
    });
    if (next === sig) return;
    sig = next;
    const body = tab === 'needs' ? needsBody(g, openV) : tab === 'freight' ? renderFreight(g) : renderOrders(g); // ==== LEAD ==== G-4
    const closeAttr = tab === 'needs' ? 'data-nd="x"' : tab === 'freight' ? 'data-fr="x"' : 'data-wo="x"';
    sheet.innerHTML = `
      <div class="tf-board-head">
        <h3>📋 ${tab === 'needs' ? L('Нужды деревни', 'Village needs') : tab === 'freight' ? L('Грузы', 'Freight') : L('Доска заказов', 'Work board')} · ${esc(String(title))}</h3>
        <button type="button" class="tf-board-x" ${closeAttr} aria-label="close">✕</button>
      </div>
      ${tabsHtml()}
      <div class="tf-board-scroll">
        ${body.scroll}
      </div>
      ${body.foot}`;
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
