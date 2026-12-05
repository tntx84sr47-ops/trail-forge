/**
 * G16: village parcel post — send/claim via parcelSend / parcelClaim / parcelsFor (E1).
 * Plain stacks and unique uid rows (grade/dur kept). Postage POSTAGE → village treasury.
 */
import type { Game, GameState, InvStack } from '@shared/types.ts';
import { POSTAGE, marketNear, parcelsFor } from '@shared/market.ts';
import { itemQty } from '@shared/inventory.ts';
import { gi } from '../gicon';
import { ensureItemsCss, gradeChip, gradeName } from './items-art.ts';
import { L, esc, localToast, nameOf, txId } from './text.ts';

export interface ParcelUi {
  update(game: Game): void;
}

function who(state: GameState, id: string): string {
  if (id === state.activeId) return L('Вы', 'You');
  const p = state.players[id];
  if (!p) return id.slice(0, 8);
  const char = p.char === 'jacqueline' ? L('Жаклин', 'Jacqueline') : p.char === 'hero' ? L('Герой', 'Hero') : String(p.char);
  return char;
}

function bagKinds(state: GameState): { id: string; qty: number }[] {
  const m = new Map<string, number>();
  for (const r of state.inventory) {
    if (r.uid) continue;
    m.set(r.id, (m.get(r.id) ?? 0) + r.qty);
  }
  return [...m.entries()].map(([id, qty]) => ({ id, qty })).sort((a, b) => a.id.localeCompare(b.id));
}

function bagUniq(state: GameState): InvStack[] {
  return state.inventory.filter((r) => !!r.uid).slice(0, 24);
}

function rowLabel(r: InvStack): string {
  const g = r.g ?? 0;
  const dur = r.dur !== undefined ? ` · ${r.dur}` : '';
  return `${nameOf(r.id)} · ${gradeName(g)}${dur}`;
}

export function mountParcelUi(root: HTMLElement, getGame: () => Game): ParcelUi {
  ensureItemsCss();
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-parcel-chip';
  chip.className = 'tf-parcel-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-parcel';
  sheet.className = 'tf-parcel';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let open = false;
  let to = '';
  let item = 'wood';
  let qty = 5;
  let uid: string | null = null;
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
    const el = (ev.target as HTMLElement).closest('[data-pv]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const act = el.dataset.pv!;
    if (act === 'x') return close();
    if (act === 'to') {
      to = el.dataset.id || to;
      sig = '';
      return render(g);
    }
    if (act === 'item') {
      item = el.dataset.id || item;
      uid = null;
      sig = '';
      return render(g);
    }
    if (act === 'uid') {
      uid = el.dataset.id || null;
      const row = g.state.inventory.find((r) => r.uid === uid);
      if (row) item = row.id;
      sig = '';
      return render(g);
    }
    if (act === 'qty') {
      qty = Math.max(1, Math.min(50, Number(el.dataset.n) || qty));
      uid = null;
      sig = '';
      return render(g);
    }
    if (act === 'send') {
      const near = marketNear(g.state);
      if (!near) {
        localToast(L('Нужен рынок деревни', 'Need a village market'));
        return;
      }
      if (!to) {
        localToast(L('Выберите получателя', 'Pick a recipient'));
        return;
      }
      const cmd = uid
        ? ({ type: 'parcelSend', villageId: near.id, to, item, qty: 1, uid, txId: txId(g.state.activeId) } as never)
        : { type: 'parcelSend' as const, villageId: near.id, to, item, qty, txId: txId(g.state.activeId) };
      const ok = g.command(cmd);
      if (!ok) localToast(L('Посылка не ушла', 'Parcel not sent'));
      else uid = null;
      sig = '';
      return render(g);
    }
    if (act === 'claim') {
      const ok = g.command({ type: 'parcelClaim', id: el.dataset.id!, txId: txId(g.state.activeId) });
      if (!ok) localToast(L('Не удалось забрать', 'Could not claim'));
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    if (!open) return;
    const s = g.state;
    const near = marketNear(s);
    const people = Object.keys(s.players).filter((id) => s.players[id]?.profile !== undefined);
    if (!people.includes(to)) to = people.find((id) => id !== s.activeId) ?? people[0] ?? s.activeId;
    const kinds = bagKinds(s);
    const uniq = bagUniq(s);
    if (uid && !uniq.some((r) => r.uid === uid)) uid = null;
    if (!uid && !kinds.some((k) => k.id === item)) item = kinds[0]?.id ?? uniq[0]?.id ?? 'wood';
    const waitingHere = near ? parcelsFor(s, s.activeId, near.id) : [];
    const waitingAll = parcelsFor(s, s.activeId);
    const elsewhere = waitingAll.length - waitingHere.length;
    const next = JSON.stringify({
      near: near?.id ?? null,
      to,
      item,
      qty,
      uid,
      coins: s.coins,
      kinds,
      uniq: uniq.map((r) => [r.uid, r.id, r.g, r.dur]),
      waiting: waitingAll.map((p) => [p.id, p.village, p.item, p.qty, p.from, p.row?.uid, p.row?.g, p.row?.dur]),
    });
    if (next === sig) return;
    sig = next;

    const have = itemQty(s.inventory, item as never);
    const canSend = uid
      ? !!(near && to && s.coins >= POSTAGE && uniq.some((r) => r.uid === uid))
      : !!(near && to && item && s.coins >= POSTAGE && have >= qty);

    const peopleRow =
      people.length === 0
        ? `<p class="tf-parcel-muted">${L('Нет получателей в мире', 'No recipients in this world')}</p>`
        : `<div class="tf-parcel-row">${people
            .map(
              (id) =>
                `<button type="button" class="${id === to ? 'on' : ''}" data-pv="to" data-id="${esc(id)}">${esc(who(s, id))}${id === s.activeId ? ` (${L('я', 'me')})` : ''}</button>`,
            )
            .join('')}</div>`;

    const itemsRow =
      kinds.length === 0 && uniq.length === 0
        ? `<p class="tf-parcel-muted">${L('Сумка пуста', 'Bag is empty')}</p>`
        : `<div class="tf-parcel-row">${kinds
            .slice(0, 10)
            .map(
              (k) =>
                `<button type="button" class="${!uid && k.id === item ? 'on' : ''}" data-pv="item" data-id="${esc(k.id)}">${gi(k.id)} ${esc(nameOf(k.id))} ×${k.qty}</button>`,
            )
            .join('')}${uniq
            .map(
              (r) =>
                `<button type="button" class="uid ${r.uid === uid ? 'on' : ''}" data-pv="uid" data-id="${esc(r.uid!)}">${gi(r.id)} ${esc(rowLabel(r))}</button>`,
            )
            .join('')}</div>`;

    const list = waitingHere.length
      ? waitingHere
          .map((p) => {
            const detail = p.row
              ? `${gi(p.row.id)} <b>${esc(rowLabel(p.row))}</b> ${gradeChip(p.row)}`
              : `${gi(p.item)} <b>${esc(nameOf(p.item))} ×${p.qty}</b>`;
            return `<div class="tf-parcel-row item" data-parcel="${esc(p.id)}" data-uid="${esc(p.row?.uid ?? '')}">
              <span>${detail} · ${esc(who(s, p.from))}</span>
              <button type="button" data-pv="claim" data-id="${esc(p.id)}">${L('Забрать', 'Claim')}</button>
            </div>`;
          })
          .join('')
      : `<p class="tf-parcel-muted">${L('Здесь нет ваших посылок', 'No parcels for you here')}</p>`;

    const vLabel = near
      ? (() => {
          const n = near.name;
          return n ? L(n.ru, n.en) : near.id;
        })()
      : L('далеко', 'far');

    const qtyRow = uid
      ? `<p class="tf-parcel-muted">${L('Уникальный предмет · 1 шт.', 'Unique item · qty 1')} · ${L('монет', 'coins')} ${s.coins}</p>`
      : `<div class="tf-parcel-row">
          <span>${L('кол-во', 'qty')}</span>
          ${[1, 5, 10].map((n) => `<button type="button" class="${qty === n ? 'on' : ''}" data-pv="qty" data-n="${n}">${n}</button>`).join('')}
          <span>${L('монет', 'coins')} ${s.coins} · ${L('в сумке', 'have')} ${have}</span>
        </div>`;

    sheet.innerHTML = `
      <div class="tf-parcel-head">
        <h3>✉️ ${L('Почта', 'Post')}</h3>
        <span class="${near ? 'ok' : 'bad'}">${esc(vLabel)} · ${L('марка', 'postage')} ${POSTAGE}¢</span>
        <button type="button" class="tf-parcel-x" data-pv="x" aria-label="close">✕</button>
      </div>
      <div class="tf-parcel-scroll">
        <h4>${L('Получатель', 'To')}</h4>
        ${peopleRow}
        <h4>${L('Что отправить', 'Send')}</h4>
        ${itemsRow}
        ${qtyRow}
        <h4>${L('Ждут здесь', 'Waiting here')}</h4>
        ${list}
        ${elsewhere > 0 ? `<p class="tf-parcel-muted">${L('Ещё в других деревнях', 'Also waiting elsewhere')}: ${elsewhere}</p>` : ''}
      </div>
      <div class="tf-parcel-foot">
        <button type="button" class="tf-parcel-go" data-pv="send" ${canSend ? '' : 'disabled'}>${L('Отправить', 'Send')} · ${POSTAGE}¢</button>
      </div>`;
  }

  return {
    update(g) {
      const near = marketNear(g.state);
      const waiting = parcelsFor(g.state, g.state.activeId).length;
      const show = !!(near || waiting > 0);
      chip.textContent = waiting > 0 ? `${L('Почта', 'Post')} · ${waiting}` : L('Почта', 'Post');
      chip.classList.toggle('waiting', waiting > 0);
      chip.hidden = !(show && sheet.hidden);
      if (open) {
        if (!near && waiting === 0) close();
        else render(g);
      }
    },
  };
}
