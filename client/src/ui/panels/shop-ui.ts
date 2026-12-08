/**
 * LEAD G-3 — the stall window (shared/shops.ts). Near an open stall that is not yours a "Stall" chip appears; the sheet lists
 * the shelf with the price and one-tap Buy (1 / 10). The owner opens the same sheet from the crate window ("🏪 Stall"): per item
 * a − / + price stepper (inside the allowed band, with what villagers would pay now), the till with "Take coins", "Restock" (the
 * crate window) and "Close stall". Every tap carries its own txId; the price the buyer saw is sent with the buy, so a repriced shelf
 * answers "price changed" and nothing moves.
 */
import type { Game, PlacedBuild } from '@shared/types.ts';
import { CONTAINER_REACH, isContainer } from '@shared/container.ts';
import { shopOf, shopView } from '@shared/shops.ts';
import { gi } from '../gicon';
import { ensureItemsCss, gradeChip } from './items-art.ts';
import { L, esc, memberName, nameOf, txId } from './text.ts';

export interface ShopUi {
  update(game: Game): void;
  open(uid: string): void;
}

const CSS = `
.tf-shop .sh-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 6px; align-content: start; }
.tf-shop .sh-row { display: grid; grid-template-columns: 36px 1fr auto; gap: 2px 8px; align-items: center; padding: 6px 8px; border-radius: 10px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.18); }
.tf-shop .sh-row .gi { width: 32px; height: 32px; grid-row: span 2; }
.tf-shop .sh-row b { font-size: 15px; }
.tf-shop .sh-row small { font-size: 12px; opacity: .8; }
.tf-shop .sh-act { grid-column: 3; grid-row: 1 / span 2; display: flex; gap: 6px; align-items: center; }
.tf-shop button.sh-b { min-width: 56px; min-height: 44px; border-radius: 10px; border: 1px solid rgba(255,255,255,.2); background: var(--btn, #2b3a2e); color: var(--ink, #eef3ea); font: 700 14px Outfit, system-ui, sans-serif; padding: 0 10px; }
.tf-shop button.sh-b.main { background: rgba(196,161,90,.35); border-color: #c4a15a; }
.tf-shop button.sh-b:disabled { opacity: .45; }
.tf-shop .sh-price { min-width: 52px; text-align: center; font-weight: 700; color: #fff1c9; }
.tf-shop .sh-empty { margin: 8px 0; opacity: .8; grid-column: 1 / -1; }
.tf-shop .w1-foot { flex-wrap: wrap; }
body[data-shop-near="1"] #w1-crate-chip { display: none !important; }
`;

export function mountShopUi(root: HTMLElement, getGame: () => Game): ShopUi {
  ensureItemsCss('lead-shop-css', CSS);
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-shop-chip';
  chip.className = 'w1-crate-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-shop';
  sheet.className = 'w1-crate tf-shop';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let openUid: string | null = null;
  let qty: 1 | 10 = 1;
  let sig = '';

  const find = (g: Game, uid: string | null): PlacedBuild | undefined => (uid ? g.state.builds.find((b) => b.uid === uid && isContainer(b) && shopOf(b)) : undefined);
  const dist = (g: Game, b: PlacedBuild) => Math.hypot(b.x - g.state.player.position.x, b.z - g.state.player.position.z);
  /** The nearest open stall within reach. */
  function nearestShop(g: Game): PlacedBuild | undefined {
    let best: PlacedBuild | undefined;
    let bd = CONTAINER_REACH;
    for (const b of g.state.builds) {
      if (!isContainer(b) || !shopOf(b)) continue;
      const d = dist(g, b);
      if (d <= bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  function render(g: Game, b: PlacedBuild): void {
    const v = shopView(g.state, g.state.activeId, b.uid);
    if (!v) return;
    const next = JSON.stringify([v, qty, g.state.coins]);
    if (next === sig) return;
    sig = next;
    const keep = sheet.querySelector('.sh-list')?.scrollTop ?? 0;
    const rows = v.rows
      .map((r) => {
        const uniq = r.u !== undefined;
        const per = uniq ? 1 : qty;
        const n = Math.min(per, r.qty);
        const hint = v.mine && r.npc ? `${L('Жители платят до', 'Villagers pay up to')} ${r.npc} 🪙` : r.custom ? `${L('обычная цена', 'usual price')} ${r.fair} 🪙` : '';
        const keyAttrs = `data-sh-k="${esc(r.k)}"`;
        const act = v.mine
          ? `<span class="sh-act"><button type="button" class="sh-b" data-sh-dn="${esc(r.k)}" ${r.price <= r.lo ? 'disabled' : ''} aria-label="${L('Дешевле', 'Cheaper')}">−</button><span class="sh-price">${r.price} 🪙</span><button type="button" class="sh-b" data-sh-up="${esc(r.k)}" ${r.price >= r.hi ? 'disabled' : ''} aria-label="${L('Дороже', 'Dearer')}">+</button></span>`
          : `<span class="sh-act"><button type="button" class="sh-b main" data-sh-buy="${esc(r.k)}" data-sh-price="${r.price}" ${g.state.coins < r.price * n ? 'disabled' : ''}>${L('Купить', 'Buy')} ${n > 1 ? '×' + n : ''} · ${r.price * n} 🪙</button></span>`;
        const chip = r.g !== undefined || uniq ? gradeChip(r.row) : '';
        const head = uniq ? `${esc(nameOf(r.item))}` : `${esc(nameOf(r.item))} ×${r.qty}`;
        return `<div class="sh-row${uniq ? ' uniq' : ''}" data-sh-row="${esc(r.item)}" ${keyAttrs}>${gi(r.item)}<b>${head} ${chip}</b><small>${v.mine ? `${r.price} 🪙 · ${esc(hint)}` : `${r.price} 🪙 ${uniq ? '' : L('за штуку', 'each')}`}</small>${act}</div>`;
      })
      .join('');
    const empty = v.mine ? L('Полка пуста. Нажмите «Выложить товар».', 'The shelf is empty. Tap "Restock".') : L('Здесь пока нечего покупать', 'Nothing to buy here yet');
    const foot = v.mine
      ? `<span>${L('Касса', 'Till')}: <b data-sh-till>${v.till} 🪙</b> · ${L('продано', 'sold')} ${v.sold}</span>
         <button type="button" class="sh-b main" data-sh-take ${v.till > 0 ? '' : 'disabled'}>${L('Забрать монеты', 'Take coins')}</button>
         <button type="button" class="sh-b" data-sh-stock>${L('Выложить товар', 'Restock')}</button>
         <button type="button" class="sh-b" data-sh-closeshop>${L('Закрыть лавку', 'Close stall')}</button>`
      : `<span>${L('У вас', 'You have')} <b>${g.state.coins} 🪙</b></span>
         <span>${L('За раз', 'Per tap')}:</span>${([1, 10] as const).map((m) => `<button type="button" class="w1-q${qty === m ? ' on' : ''}" data-sh-qty="${m}">${m}</button>`).join('')}`;
    sheet.innerHTML = `
      <div class="w1-head">
        <h3>🏪 ${esc(v.name || L('Лавка', 'Stall'))}</h3>
        <span class="w1-owner">${L('Хозяин', 'Owner')}: ${esc(memberName(g.state, v.owner))}</span>
        <button type="button" class="w1-x" data-sh-close aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="sh-list">${rows || `<p class="sh-empty">${empty}</p>`}</div>
      <div class="w1-foot">${foot}</div>`;
    const l = sheet.querySelector('.sh-list');
    if (l) l.scrollTop = keep;
  }

  function close(): void {
    openUid = null;
    sig = '';
    sheet.hidden = true;
  }

  sheet.addEventListener('click', (e) => {
    const g = getGame();
    const el = e.target as HTMLElement;
    if (el.closest('[data-sh-close]')) return close();
    const q = el.closest('[data-sh-qty]') as HTMLElement | null;
    if (q) {
      qty = q.dataset.shQty === '10' ? 10 : 1;
      sig = '';
      return;
    }
    const b = find(g, openUid);
    const shop = shopOf(b);
    if (!b || !shop) return close();
    const buy = el.closest('[data-sh-buy]') as HTMLElement | null;
    if (buy) {
      const r = shopView(g.state, g.state.activeId, b.uid)?.rows.find((x) => x.k === buy.dataset.shBuy);
      if (!r) return;
      g.command({ type: 'shopBuy', uid: b.uid, item: r.item, ...(r.g !== undefined ? { g: r.g } : {}), ...(r.u !== undefined ? { itemUid: r.u } : {}), qty: r.u !== undefined ? 1 : Math.max(1, Math.min(qty, r.qty)), price: Number(buy.dataset.shPrice), txId: txId(g.state.activeId) } as never);
      sig = '';
      return;
    }
    const step = (k: string, dir: 1 | -1) => {
      const v = shopView(g.state, g.state.activeId, b.uid)?.rows.find((r) => r.k === k);
      if (v) g.command({ type: 'shopPrice', uid: b.uid, item: v.item, ...(v.g !== undefined ? { g: v.g } : {}), ...(v.u !== undefined ? { itemUid: v.u } : {}), price: Math.max(v.lo, Math.min(v.hi, v.price + dir)) } as never);
      sig = '';
    };
    const dn = el.closest('[data-sh-dn]') as HTMLElement | null;
    if (dn) return step(dn.dataset.shDn!, -1);
    const up = el.closest('[data-sh-up]') as HTMLElement | null;
    if (up) return step(up.dataset.shUp!, 1);
    if (el.closest('[data-sh-take]')) {
      g.command({ type: 'shopTill', uid: b.uid, txId: txId(g.state.activeId) } as never);
      sig = '';
      return;
    }
    if (el.closest('[data-sh-stock]')) {
      const uid = b.uid;
      close();
      window.dispatchEvent(new CustomEvent('tf:crate', { detail: uid }));
      return;
    }
    if (el.closest('[data-sh-closeshop]')) {
      g.command({ type: 'shopClose', uid: b.uid, txId: txId(g.state.activeId) } as never);
      close();
    }
  });
  chip.addEventListener('click', () => {
    const b = nearestShop(getGame());
    if (b) api.open(b.uid);
  });
  window.addEventListener('tf:shop', (e) => api.open((e as CustomEvent<string>).detail));

  const api: ShopUi = {
    open(uid) {
      const g = getGame();
      const b = find(g, uid);
      if (!b) return;
      if (dist(g, b) > CONTAINER_REACH) return;
      openUid = uid;
      sig = '';
    },
    update(g) {
      const st = g.state;
      if (openUid) {
        const b = find(g, openUid);
        if (!b || dist(g, b) > CONTAINER_REACH + 0.5) close();
        else if (st.panel) sheet.hidden = true;
        else {
          sheet.hidden = false;
          render(g, b);
        }
      }
      const near = nearestShop(g);
      const mine = !!near && near.owner === st.activeId;
      // the owner reaches the stall from the crate window; everybody else gets the Stall chip instead of the Crate chip
      document.body.dataset.shopNear = near && !mine ? '1' : '';
      const show = !!near && !mine && !openUid && !st.panel && !st.story?.card;
      chip.hidden = !show;
      if (show) {
        const label = `🏪 ${shopOf(near)?.name || L('Лавка', 'Stall')}`;
        if (chip.textContent !== label) chip.textContent = label;
      }
    },
  };
  return api;
}
