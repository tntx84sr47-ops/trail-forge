/**
 * G17: family shared store panel — familyPut / familyTake (plain + coins + uid).
 * Chip in Family worlds; adults can take, everyone can put (canUseFamilyStore).
 */
import type { Game, GameState, InvStack } from '@shared/types.ts';
import { canUseFamilyStore } from '@shared/market.ts';
import { gi } from '../gicon';
import { ensureItemsCss, gradeChip, gradeName } from './items-art.ts';
import { L, esc, localToast, nameOf, txId } from './text.ts';
import { giftClick, giftRowsHtml, giftSig, myPurseLabel } from './coin-gift-ui.ts'; // ==== LEAD ==== S-e8a914e
import { goalCheer, goalChipSuffix, goalClick, goalHtml, goalSig } from './family-goal-ui.ts'; // ==== LEAD ==== S-7480564

export interface FamilyUi {
  update(game: Game): void;
}

function bagKinds(state: GameState): { id: string; qty: number }[] {
  const m = new Map<string, number>();
  for (const r of state.inventory) {
    if (r.uid) continue;
    m.set(r.id, (m.get(r.id) ?? 0) + r.qty);
  }
  return [...m.entries()].map(([id, qty]) => ({ id, qty })).sort((a, b) => a.id.localeCompare(b.id));
}

function rowLabel(r: InvStack): string {
  const g = r.g ?? 0;
  const dur = r.dur !== undefined ? ` · ${r.dur}` : '';
  return `${nameOf(r.id)} · ${gradeName(g)}${dur}`;
}

export function mountFamilyUi(root: HTMLElement, getGame: () => Game): FamilyUi {
  ensureItemsCss();
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-family-chip';
  chip.className = 'tf-family-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-family';
  sheet.className = 'tf-family';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let open = false;
  let qty = 5;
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
    const el = (ev.target as HTMLElement).closest('[data-fm]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const act = el.dataset.fm!;
    if (act === 'x') return close();
    if (act === 'gift') { giftClick(el, g); sig = ''; return render(g); } // ==== LEAD ==== S-e8a914e
    if (act === 'goal') { goalClick(el, g); sig = ''; return render(g); } // ==== LEAD ==== S-7480564
    if (act === 'qty') {
      qty = Math.max(1, Math.min(50, Number(el.dataset.n) || qty));
      sig = '';
      return render(g);
    }
    if (act === 'put' || act === 'take') {
      const kind = act === 'put' ? 'familyPut' : 'familyTake';
      const what = el.dataset.what!;
      const n = Math.max(1, Number(el.dataset.n) || qty);
      const cmd =
        what === 'coins'
          ? ({ type: kind, coins: n, txId: txId(g.state.activeId) } as const)
          : ({ type: kind, item: what, qty: n, txId: txId(g.state.activeId) } as const);
      const ok = g.command(cmd);
      if (!ok) localToast(act === 'put' ? L('Не удалось положить', 'Could not put') : L('Не удалось взять', 'Could not take'));
      sig = '';
      return render(g);
    }
    if (act === 'putu' || act === 'takeu') {
      const kind = act === 'putu' ? 'familyPut' : 'familyTake';
      const ok = g.command({ type: kind, uid: el.dataset.id!, txId: txId(g.state.activeId) } as never);
      if (!ok) localToast(L('Уникальный предмет не перенесён', 'Unique item not moved'));
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    if (!open) return;
    const s = g.state;
    if (!s.familyMode) return close();
    const f = s.market.family;
    const canTake = canUseFamilyStore(s, s.activeId, 'take');
    const canPut = canUseFamilyStore(s, s.activeId, 'put');
    const stored = Object.entries(f.items).filter(([, q]) => q > 0);
    const uniq = f.uniq ?? [];
    const kinds = bagKinds(s);
    const bagU = s.inventory.filter((r) => !!r.uid);
    const next = JSON.stringify({
      coins: s.coins,
      fam: f.coins,
      items: f.items,
      uniq: uniq.map((r) => [r.uid, r.g, r.dur]),
      bag: kinds,
      bagU: bagU.map((r) => r.uid),
      qty,
      canTake,
      canPut,
      gift: giftSig(s), // ==== LEAD ==== S-e8a914e
      goal: goalSig(s), // ==== LEAD ==== S-7480564
    });
    if (next === sig) return;
    sig = next;

    const coinsRow = `<div class="tf-family-row">
      <span>${gi('coins') || '🪙'} <b>${L('Семья', 'Family')} ${f.coins}</b> · ${myPurseLabel(s) /* ==== LEAD ==== S-e8a914e */} ${s.coins}</span>
      <button type="button" data-fm="put" data-what="coins" data-n="5" ${canPut && s.coins >= 5 ? '' : 'disabled'}>${L('Положить', 'Put')} 5</button>
      <button type="button" data-fm="take" data-what="coins" data-n="5" ${canTake && f.coins >= 5 ? '' : 'disabled'}>${L('Взять', 'Take')} 5</button>
    </div>`;

    const storePlain = stored
      .map(([id, q]) => {
        const n = Math.min(qty, q);
        return `<div class="tf-family-row">
                <span>${gi(id)} <b>${esc(nameOf(id))} ×${q}</b></span>
                <button type="button" data-fm="take" data-what="${esc(id)}" data-n="${n}" ${canTake && n > 0 ? '' : 'disabled'}>${L('Взять', 'Take')} ×${n}</button>
              </div>`;
      })
      .join('');

    const storeUniq = uniq
      .map(
        (r) => `<div class="tf-family-row uid" data-uid="${esc(r.uid!)}">
          <span>${gi(r.id)} <b>${esc(rowLabel(r))}</b> ${gradeChip(r)}</span>
          <button type="button" data-fm="takeu" data-id="${esc(r.uid!)}" ${canTake ? '' : 'disabled'}>${L('Взять', 'Take')}</button>
        </div>`,
      )
      .join('');

    const storeBody =
      stored.length === 0 && uniq.length === 0
        ? `<p class="tf-family-muted">${L('Склад пуст', 'Store is empty')}</p>`
        : `${storePlain}${storeUniq}`;

    const bagPlain =
      kinds.length === 0
        ? `<p class="tf-family-muted">${L('В сумке нет обычных стопок', 'No plain stacks in bag')}</p>`
        : kinds
            .map((k) => {
              const n = Math.min(qty, k.qty);
              return `<div class="tf-family-row">
                <span>${gi(k.id)} <b>${esc(nameOf(k.id))}</b> · ${k.qty}</span>
                <button type="button" data-fm="put" data-what="${esc(k.id)}" data-n="${n}" ${canPut && n > 0 ? '' : 'disabled'}>${L('Положить', 'Put')} ×${n}</button>
              </div>`;
            })
            .join('');

    const bagUniqHtml = bagU
      .map(
        (r) => `<div class="tf-family-row uid" data-bag-uid="${esc(r.uid!)}">
          <span>${gi(r.id)} <b>${esc(rowLabel(r))}</b> ${gradeChip(r)}</span>
          <button type="button" data-fm="putu" data-id="${esc(r.uid!)}" ${canPut ? '' : 'disabled'}>${L('Положить', 'Put')}</button>
        </div>`,
      )
      .join('');

    sheet.innerHTML = `
      <div class="tf-family-head">
        <h3>🏠 ${L('Семейный склад', 'Family store')}</h3>
        <span>${canTake ? L('можно брать', 'can take') : L('только класть', 'put only')}</span>
        <button type="button" class="tf-family-x" data-fm="x" aria-label="close">✕</button>
      </div>
      <div class="tf-family-scroll">
        ${goalHtml(s) /* ==== LEAD ==== S-7480564 */}
        ${coinsRow}
        ${giftRowsHtml(s) /* ==== LEAD ==== S-e8a914e */}
        <div class="tf-family-row">
          <span>${L('кол-во', 'qty')}</span>
          ${[1, 5, 10].map((n) => `<button type="button" class="${qty === n ? 'on' : ''}" data-fm="qty" data-n="${n}">${n}</button>`).join('')}
        </div>
        <h4>${L('На складе', 'In store')}</h4>
        ${storeBody}
        <h4>${L('Ваша сумка', 'Your bag')}</h4>
        ${bagPlain}${bagUniqHtml}
      </div>`;
  }

  return {
    update(g) {
      const show = !!g.state.familyMode;
      chip.textContent = L('Семья', 'Family') + (show ? goalChipSuffix(g.state) : ''); // ==== LEAD ==== S-7480564 goal on the chip
      if (show) goalCheer(g.state); // ==== LEAD ==== S-7480564
      chip.hidden = !(show && sheet.hidden);
      if (open) {
        if (!g.state.familyMode) close();
        else render(g);
      }
    },
  };
}
