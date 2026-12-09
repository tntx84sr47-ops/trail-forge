/**
 * G11: pack haul / delivery panel on live packRoutes + packBuy/packDeliver (E1).
 * Chip near a market (routes) or while carrying a pack; Buy from here, Deliver at another village.
 * While hauling: bottom pin + gold ring on the best funded destination (projector), no hot-file hooks.
 * Prices and funding come only from shared/market — no client quote authority.
 */
import { courierInfo } from '@shared/courier.ts'; // ==== LEAD ==== G-8b
import { caravanInfo } from '@shared/caravan.ts'; // ==== LEAD ==== G-8b
import { courierCardHtml, routeSubHtml } from '../courier-ui.ts'; // ==== LEAD ==== G-8b
import type { Game } from '@shared/types.ts';
import {
  PACK_MIN_DIST,
  PACK_UNITS,
  STOCK_ITEM,
  type TradeKey,
  hasCartNear,
  marketNear,
  packPayout,
  packRoutes,
  villageMarket,
} from '@shared/market.ts';
import { packDestGuide } from '@shared/pack-dest-guide.ts';
import { gi } from '../gicon';
import type { Projector } from './quest-ui.ts';
import { L, esc, localToast, nameOf, txId } from './text.ts';

export interface PackUi {
  update(game: Game): void;
}

function vName(g: Game, id: string): string {
  const n = villageMarket(g.state, id)?.name;
  return n ? L(n.ru, n.en) : id;
}

/** Best delivery village for a pack already on the back (source stock no longer matters). Prefer bound `to`. */
function packDestHint(
  g: Game,
  pack: { key: string; from: string; qty: number; to?: string },
): { to: string; dist: number; payout: number; funded: boolean } | null {
  const from = villageMarket(g.state, pack.from);
  if (!from) return null;
  const one = (vid: string) => {
    const to = villageMarket(g.state, vid);
    if (!to || vid === pack.from) return null;
    const dist = Math.hypot(from.center.x - to.center.x, from.center.z - to.center.z);
    if (dist < PACK_MIN_DIST) return null;
    const payout = Math.floor(packPayout(from, to, pack.key as TradeKey, pack.qty));
    return { to: vid, dist: Math.round(dist), payout, funded: to.stock.coins >= payout };
  };
  // G143: Buy locked a destination — pin / ring / chip follow that village only
  if (pack.to) return one(pack.to);
  let best: { to: string; dist: number; payout: number; funded: boolean } | null = null;
  for (const v of g.state.villages) {
    const row = one(v.id);
    if (!row) continue;
    if (
      !best ||
      Number(row.funded) > Number(best.funded) ||
      (row.funded === best.funded && (row.payout > best.payout || (row.payout === best.payout && row.dist < best.dist)))
    ) {
      best = row;
    }
  }
  return best;
}

export function mountPackUi(root: HTMLElement, getGame: () => Game, getProjector: () => Projector | null = () => null): PackUi {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-pack-chip';
  chip.className = 'tf-pack-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-pack';
  sheet.className = 'tf-pack';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  const pin = document.createElement('div');
  pin.id = 'tf-pack-pin';
  pin.className = 'tf-pack-pin';
  pin.hidden = true;
  pin.innerHTML = `<span class="tf-pack-pin-arrow">▲</span><span class="tf-pack-pin-text"></span><span class="tf-pack-pin-dist"></span>`;
  const ring = document.createElement('div');
  ring.id = 'tf-pack-ring';
  ring.className = 'tf-pack-ring';
  ring.hidden = true;
  ring.innerHTML = `<i class="tf-pack-ring-ico">🎒</i>`;
  root.append(chip, sheet, pin, ring);
  const pinArrow = pin.querySelector('.tf-pack-pin-arrow') as HTMLElement;
  const pinText = pin.querySelector('.tf-pack-pin-text') as HTMLElement;
  const pinDist = pin.querySelector('.tf-pack-pin-dist') as HTMLElement;
  const ringIco = ring.querySelector('.tf-pack-ring-ico') as HTMLElement;

  let open = false;
  let sig = '';

  function renderGoal(g: Game): void {
    const pack = g.state.market.packs[g.state.activeId];
    if (!pack || g.state.panel || !sheet.hidden) {
      pin.hidden = true;
      ring.hidden = true;
      pin.classList.remove('near', 'ready');
      ring.classList.remove('near', 'ready');
      return;
    }
    const hint = packDestHint(g, pack);
    const dest = hint && villageMarket(g.state, hint.to);
    const phase = packDestGuide(g.state)?.phase ?? 'travel';
    if (!hint || !dest) {
      pin.hidden = true;
      ring.hidden = true;
      pin.classList.remove('near', 'ready');
      ring.classList.remove('near', 'ready');
      return;
    }
    const item = STOCK_ITEM[pack.key as TradeKey];
    // G221: pin copy tracks approach phase (same phases as mount haul chip)
    if (phase === 'ready') {
      pinText.textContent = `${L('Сдать пак!', 'Deliver pack!')} · ${nameOf(item)}`;
    } else if (phase === 'near') {
      pinText.textContent = `${L('Близко', 'Near')} · ${nameOf(item)} → ${vName(g, hint.to)}`;
    } else {
      pinText.textContent = `${L('Сдать пак', 'Deliver pack')} · ${nameOf(item)} → ${vName(g, hint.to)}${hint.funded ? '' : ` (${L('нет монет', 'unfunded')})`}`;
    }
    const p = g.state.player.position;
    const dist = Math.hypot(dest.center.x - p.x, dest.center.z - p.z);
    pinDist.textContent = phase === 'ready' ? L('здесь', 'here') : `${Math.round(dist)} ${L('м', 'm')}`;
    pin.hidden = false;
    pin.dataset.to = hint.to;
    pin.dataset.funded = hint.funded ? '1' : '0';
    pin.dataset.phase = phase;
    pin.classList.toggle('near', phase === 'near');
    pin.classList.toggle('ready', phase === 'ready');
    ring.classList.toggle('near', phase === 'near');
    ring.classList.toggle('ready', phase === 'ready');
    const pr = getProjector();
    if (!pr) {
      pinArrow.style.visibility = 'hidden';
      ring.hidden = true;
      return;
    }
    const gy = g.heightAt(dest.center.x, dest.center.z);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const s0 = pr(dest.center.x, gy + 0.4, dest.center.z);
    let dx = s0.sx - W / 2;
    let dy = s0.sy - H / 2;
    if (s0.behind) {
      dx = -dx;
      dy = -dy;
      if (Math.abs(dx) < 1) dx = 1;
    }
    pinArrow.style.visibility = 'visible';
    pinArrow.style.transform = `rotate(${(Math.atan2(dy, dx) * 180) / Math.PI + 90}deg)`;
    const inside = !s0.behind && s0.sx > 20 && s0.sx < W - 20 && s0.sy > 22 && s0.sy < H - 24;
    if (!inside || dist < 4) {
      ring.hidden = true;
      return;
    }
    const rr = Math.max(8, dest.radius * 0.55);
    const ex = pr(dest.center.x + rr, gy + 0.2, dest.center.z);
    const ez = pr(dest.center.x, gy + 0.2, dest.center.z + rr);
    const rpx = Math.max(18, Math.min(160, Math.max(Math.hypot(ex.sx - s0.sx, ex.sy - s0.sy), Math.hypot(ez.sx - s0.sx, ez.sy - s0.sy))));
    ring.hidden = false;
    ringIco.textContent = '🎒';
    ring.style.left = `${s0.sx}px`;
    ring.style.top = `${s0.sy}px`;
    ring.style.width = `${rpx * 2}px`;
    ring.style.height = `${rpx * 0.8}px`;
  }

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
    const el = (ev.target as HTMLElement).closest('[data-pk]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const act = el.dataset.pk!;
    if (act === 'x') return close();
    if (act === 'buy') {
      const near = marketNear(g.state);
      const key = el.dataset.key as TradeKey;
      const to = el.dataset.to || undefined;
      if (!near || !key) return;
      // G141/G143: button already greys unfunded rows; refuse anyway if the chosen dest lost funding
      const route = packRoutes(g.state, near.id, 8).find((r) => r.key === key && (!to || r.to === to));
      if (route && !route.funded) {
        localToast(L('У деревни нет монет', 'Village has no coins'));
        return;
      }
      const ok = g.command({ type: 'packBuy', villageId: near.id, key, to, txId: txId(g.state.activeId) });
      if (!ok) localToast(L('Пак не взят', 'Could not buy the pack'));
      sig = '';
      return render(g);
    }
    if (act === 'deliver') {
      const ok = g.command({ type: 'packDeliver', txId: txId(g.state.activeId) });
      if (!ok) localToast(L('Сдать пак не вышло', 'Could not deliver the pack'));
      sig = '';
      return render(g);
    }
    if (act === 'cancel') {
      const ok = g.command({ type: 'packCancel', txId: txId(g.state.activeId) });
      if (!ok) localToast(L('Отменить не вышло', 'Could not cancel the haul'));
      else localToast(L('Доставка отменена', 'Haul cancelled'));
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    if (!open) return;
    const s = g.state;
    const pack = s.market.packs[s.activeId];
    const near = marketNear(s);
    const routes = near && !pack ? packRoutes(s, near.id, 5) : [];
    const haulPhase = pack ? packDestGuide(s)?.phase ?? 'travel' : null;
    const next = JSON.stringify({
      pack: pack ? { key: pack.key, from: pack.from, to: pack.to ?? null, paid: pack.paid, qty: pack.qty } : null,
      near: near?.id ?? null,
      coins: s.coins,
      routes: routes.map((r) => [r.to, r.key, r.cost, r.payout, r.funded, r.profit]),
      labor: s.labor?.points,
      // G232: redraw when haul phase hits ready for Deliver pulse
      haulPhase,
      cr: [courierInfo(s).xp, Math.round(caravanInfo(s).mul * 100)], // ==== LEAD ==== G-8b redraw when the courier xp or the cart factor changes
    });
    if (next === sig) return;
    sig = next;

    let body = '';
    if (pack) {
      const from = villageMarket(s, pack.from);
      const to = near;
      const item = STOCK_ITEM[pack.key as TradeKey];
      const bound = pack.to ? vName(g, pack.to) : '';
      let deliverBtn = '';
      let note = '';
      if (!to) {
        note = bound
          ? `<p class="tf-pack-muted">${L('Идите в', 'Go to')} ${esc(bound)}</p>`
          : `<p class="tf-pack-muted">${L('Идите на другой рынок, чтобы сдать', 'Reach another market to deliver')}</p>`;
      } else if (from && to.id === from.id) {
        note = `<p class="tf-pack-muted">${L('Нужен другой посёлок (не откуда взяли)', 'Need a different village than the source')}</p>`;
      } else if (pack.to && to.id !== pack.to) {
        note = `<p class="tf-pack-note bad">${L('Этот пак только для', 'This pack is only for')} ${esc(bound)}</p>`;
        deliverBtn = `<button type="button" class="tf-pack-go deliver" data-pk="deliver" disabled>${L('Сдать пак', 'Deliver pack')}</button>`;
      } else if (from) {
        const bonus = Math.min(0.5, hasCartNear(s, s.activeId) ? 0.1 : 0);
        const pay = Math.floor(packPayout(from, to, pack.key as TradeKey, pack.qty) * (1 + bonus));
        const room = to.stock[pack.key as TradeKey] + pack.qty <= to.cap;
        const funded = to.stock.coins >= pay;
        const ready = haulPhase === 'ready' && room && funded;
        note = !room
          ? `<p class="tf-pack-note bad">${L('На складе нет места', 'Village stock is full')}</p>`
          : !funded
            ? `<p class="tf-pack-note bad">${L('У деревни нет монет', 'Village has no coins')} (${Math.floor(to.stock.coins)})</p>`
            : `<p class="tf-pack-note ok">${L('Готово к сдаче', 'Ready to deliver')} · ${vName(g, to.id)}</p>`;
        deliverBtn = `<button type="button" class="tf-pack-go deliver${ready ? ' ready' : ''}" data-pk="deliver"${ready ? ' data-haul-ready="1"' : ''} ${room && funded ? '' : 'disabled'}>${L('Сдать пак', 'Deliver pack')} · ${pay}¢</button>`;
      }
      const cancelBtn = `<button type="button" class="tf-pack-go cancel" data-pk="cancel">${L('Отменить доставку', 'Cancel haul')}</button>`;
      body = `
        <div class="tf-pack-have" data-pack="${esc(pack.uid)}" data-to="${esc(pack.to ?? '')}">
          ${gi(item)} <b>${esc(nameOf(item))} ×${pack.qty}</b>
          <span>${L('из', 'from')} ${esc(vName(g, pack.from))}${bound ? ` → ${esc(bound)}` : ''} · ${L('оплачено', 'paid')} ${pack.paid}¢</span>
        </div>
        ${note}
        ${deliverBtn}
        ${cancelBtn}
        <p class="tf-pack-muted">${L('Отмена вернёт товар в деревню-источник и сколько монет у неё ещё осталось от покупки.', 'Cancel returns goods to the source village and refunds what that village still holds.')}</p>`;
    } else if (near) {
      if (!routes.length) {
        body = `<p class="tf-pack-muted">${L('Здесь нет выгодных маршрутов', 'No good routes from here')}</p>`;
      } else {
        // Prefer funded destinations first so the family does not walk into a broke village.
        const ordered = [...routes].sort((a, b) => Number(b.funded) - Number(a.funded) || b.profit - a.profit);
        body = `<ul class="tf-pack-routes">${ordered
          .map((r) => {
            const item = STOCK_ITEM[r.key];
            const can = s.coins >= r.cost && r.funded;
            return `<li class="${r.funded ? 'funded' : 'unfunded'}">
              <div>${gi(item)} <b>${esc(nameOf(item))} ×${PACK_UNITS}</b>
                → ${esc(vName(g, r.to))} · ${r.dist} ${L('м', 'm')}
                <small>${L('цена', 'cost')} ${r.cost} → ${L('выплата', 'payout')} ${r.payout} (${r.profit >= 0 ? '+' : ''}${r.profit})
                ${r.funded ? '' : ` · ${L('нет монет у цели — не бери', 'dest unfunded — do not take')}`}</small>
                ${routeSubHtml(g, near.id, r.to)}
              </div>
              <button type="button" data-pk="buy" data-key="${r.key}" data-to="${esc(r.to)}" ${can ? '' : 'disabled'}>${r.funded ? `${L('Взять', 'Buy')} ${PACK_UNITS}` : L('Нет монет', 'No coins')}</button>
            </li>`;
          })
          .join('')}</ul>`;
      }
    } else {
      body = `<p class="tf-pack-muted">${L('Подойдите к рынку деревни', 'Stand at a village market')}</p>`;
    }

    const here = near ? vName(g, near.id) : L('в пути', 'en route');
    sheet.innerHTML = `
      <div class="tf-pack-head">
        <h3>🎒 ${L('Доставка паков', 'Pack haul')}</h3>
        <span>${esc(here)} · ${L('монет', 'coins')} ${s.coins}</span>
        <button type="button" class="tf-pack-x" data-pk="x" aria-label="close">✕</button>
      </div>
      <div class="tf-pack-scroll">${courierCardHtml(g)}${body}</div>
      <div class="tf-pack-foot">
        <p class="tf-pack-muted">${L('10 ед. товара · пешком медленнее, верхом/телега быстрее', '10 units · foot is slow; mount/cart is faster')}</p>
      </div>`;
  }

  return {
    update(g) {
      const pack = g.state.market.packs[g.state.activeId];
      const near = marketNear(g.state);
      const show = !!(pack || near);
      const phase = pack ? packDestGuide(g.state)?.phase ?? 'travel' : null;
      if (pack) {
        const hint = packDestHint(g, pack);
        // G221: chip label follows near/ready like the mount haul chip
        if (phase === 'ready') chip.textContent = L('Сдать пак!', 'Deliver pack!');
        else if (phase === 'near' && hint)
          chip.textContent = `${L('Близко', 'Near')} → ${vName(g, hint.to)}`;
        else chip.textContent = hint ? `${L('Пак', 'Pack')} → ${vName(g, hint.to)}` : L('Пак', 'Pack');
        chip.title = hint
          ? `${vName(g, hint.to)} · ${hint.dist} ${L('м', 'm')} · ${hint.payout}¢${hint.funded ? '' : ` · ${L('нет монет', 'unfunded')}`}`
          : '';
        chip.dataset.to = hint?.to ?? '';
        chip.dataset.dist = hint ? String(hint.dist) : '';
        chip.dataset.funded = hint ? (hint.funded ? '1' : '0') : '';
        chip.dataset.phase = phase ?? '';
      } else {
        chip.textContent = L('Доставка', 'Haul');
        chip.title = '';
        chip.dataset.to = '';
        chip.dataset.dist = '';
        chip.dataset.funded = '';
        chip.dataset.phase = '';
      }
      chip.classList.toggle('hauling', !!pack);
      chip.classList.toggle('near', phase === 'near');
      chip.classList.toggle('ready', phase === 'ready');
      chip.hidden = !(show && sheet.hidden);
      if (open) {
        if (!pack && !near) close();
        else render(g);
      }
      renderGoal(g);
    },
  };
}
