/**
 * T-23 W1 client: the crate. A "Open crate" chip appears within reach (4.5 m) of a crate; the sheet shows the crate (12 stacks)
 * next to the bag. One tap moves a stack (1 / 10 / all). Every tap carries its own txId (E1 pattern), so a double tap or a
 * network replay moves things once. Rights are pre-checked with the shared `can()` so the player gets a reason, not silence.
 * G106: unique graded rows (uid) use containerPut/Take + itemUid so grade/dur/by survive the move.
 */
import type { Game, InvStack, PlacedBuild } from '@shared/types.ts';
import { CONTAINER_REACH, CONTAINER_STACK_MAX, contentsOf, isContainer, slotsOf } from '@shared/container.ts'; // ==== LEAD ==== G-5 slotsOf: an upgraded shop has more shelves
import { accessOf, can, roleOf, type Access } from '@shared/rights.ts';
import { gi } from '../gicon';
import { ensureItemsCss, gradeChip, gradeName } from './items-art.ts';
import { L, esc, localToast, memberName, nameOf, txId } from './text.ts';
import { rightsView } from './rights-view.ts';
import { shopOf } from '@shared/shops.ts'; // ==== LEAD ==== G-3

export interface CrateUi {
  update(game: Game): void;
  open(uid: string): void;
}

export const ACCESS_ICON: Record<Access, string> = { personal: '🔒', family: '👪', public: '🌐' };
export const accessLabel = (a: Access): string => (a === 'personal' ? L('Только я', 'Only me') : a === 'family' ? L('Семья', 'Family') : L('Все', 'Everyone'));

const plain = (s: InvStack) => s.uid === undefined;

function rowLabel(r: InvStack): string {
  const g = r.g ?? 0;
  const dur = r.dur !== undefined ? ` · ${r.dur}` : '';
  return `${nameOf(r.id)} · ${gradeName(g)}${dur}`;
}

export function nearestCrate(game: Game): PlacedBuild | undefined {
  const p = game.state.player.position;
  let best: PlacedBuild | undefined;
  let bd = CONTAINER_REACH;
  for (const b of game.state.builds) {
    if (!isContainer(b)) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d <= bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

export function mountCrateUi(root: HTMLElement, getGame: () => Game): CrateUi {
  ensureItemsCss();
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'w1-crate-chip';
  chip.className = 'w1-crate-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'w1-crate';
  sheet.className = 'w1-crate';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let openUid: string | null = null;
  let qtyMode: '1' | '10' | 'all' = '1';
  let sig = '';

  const find = (g: Game, uid: string | null): PlacedBuild | undefined => (uid ? g.state.builds.find((b) => b.uid === uid && isContainer(b)) : undefined);

  function denyText(g: Game, b: PlacedBuild, act: 'store_put' | 'store_take'): string {
    const role = roleOf(rightsView(g.state), g.state.activeId, b);
    const access = accessOf(b);
    if (act === 'store_take' && role === 'child' && access === 'family') return L('Дети могут только класть в общий ящик', 'Kids can only put things into a family crate');
    if (access === 'personal') return L('Это личный ящик — он закрыт для вас', 'This is a personal crate — it is closed to you');
    return act === 'store_put' ? L('Класть сюда вам нельзя', 'You cannot put things here') : L('Брать отсюда вам нельзя', 'You cannot take things from here');
  }

  function movePlain(g: Game, b: PlacedBuild, dir: 'put' | 'take', item: string): void {
    const act = dir === 'put' ? 'store_put' : 'store_take';
    if (!can(rightsView(g.state), g.state.activeId, act, b)) return localToast(denyText(g, b, act));
    const have =
      dir === 'put'
        ? (g.state.inventory.find((s) => s.id === item && plain(s))?.qty ?? 0)
        : (contentsOf(b).find((s) => s.id === item && plain(s))?.qty ?? 0);
    let n = qtyMode === '1' ? 1 : qtyMode === '10' ? 10 : have;
    n = Math.min(n, have);
    if (n <= 0) return;
    if (dir === 'put') {
      const row = contentsOf(b).find((s) => s.id === item && plain(s));
      if (!row && contentsOf(b).length >= slotsOf(b)) return localToast(L(`Ящик полон: ${slotsOf(b)} из ${slotsOf(b)} ячеек`, `The crate is full: ${slotsOf(b)} of ${slotsOf(b)} slots`));
      const room = CONTAINER_STACK_MAX - (row?.qty ?? 0);
      if (room <= 0) return localToast(L('Эта стопка уже полная', 'That stack is already full'));
      n = Math.min(n, room);
    }
    g.command({ type: dir === 'put' ? 'containerPut' : 'containerTake', uid: b.uid, item, qty: n, txId: txId(g.state.activeId) });
  }

  function moveUid(g: Game, b: PlacedBuild, dir: 'put' | 'take', itemUid: string): void {
    const act = dir === 'put' ? 'store_put' : 'store_take';
    if (!can(rightsView(g.state), g.state.activeId, act, b)) return localToast(denyText(g, b, act));
    if (dir === 'put') {
      const row = g.state.inventory.find((s) => s.uid === itemUid);
      if (!row) return;
      if (contentsOf(b).length >= slotsOf(b)) return localToast(L(`Ящик полон: ${slotsOf(b)} из ${slotsOf(b)} ячеек`, `The crate is full: ${slotsOf(b)} of ${slotsOf(b)} slots`));
      g.command({
        type: 'containerPut',
        uid: b.uid,
        item: row.id,
        qty: 1,
        itemUid,
        txId: txId(g.state.activeId),
      } as never);
      return;
    }
    const row = contentsOf(b).find((s) => s.uid === itemUid);
    if (!row) return;
    g.command({
      type: 'containerTake',
      uid: b.uid,
      item: row.id,
      qty: 1,
      itemUid,
      txId: txId(g.state.activeId),
    } as never);
  }

  function tilePlain(id: string, qty: number, kind: 'put' | 'take', ok: boolean): string {
    return `<button type="button" class="w1-tile${ok ? '' : ' off'}" data-w1-${kind}="${esc(id)}" aria-label="${esc(nameOf(id))} ${qty}">${gi(id)}<b>${qty}</b><small>${esc(nameOf(id))}</small></button>`;
  }

  function tileUid(r: InvStack, kind: 'put' | 'take', ok: boolean): string {
    const u = r.uid!;
    return `<button type="button" class="w1-tile uid${ok ? '' : ' off'}" data-w1-${kind}u="${esc(u)}" aria-label="${esc(rowLabel(r))}">${gi(r.id)}${gradeChip(r)}<b>1</b><small>${esc(rowLabel(r))}</small></button>`;
  }

  function render(g: Game, b: PlacedBuild): void {
    const access = accessOf(b);
    const canPut = can(rightsView(g.state), g.state.activeId, 'store_put', b);
    const canTake = can(rightsView(g.state), g.state.activeId, 'store_take', b);
    const slots = contentsOf(b);
    const bagPlain = g.state.inventory.filter((s) => s.qty > 0 && plain(s));
    const bagUid = g.state.inventory.filter((s) => !!s.uid);
    const owner = b.owner ? memberName(g.state, b.owner) : L('ничей', 'nobody');
    const next = [
      b.uid,
      access,
      owner,
      canPut,
      canTake,
      qtyMode,
      slots.map((s) => (s.uid ? `u:${s.uid}:${s.g}:${s.dur}` : `${s.id}:${s.qty}`)).join(','),
      bagPlain.map((s) => `${s.id}:${s.qty}`).join(','),
      bagUid.map((s) => s.uid).join(','),
      shopOf(b) ? `shop${slotsOf(b)}` : '', // ==== LEAD ==== G-3 / G-5 (shelf count)
    ].join('|');
    if (next === sig) return;
    sig = next;
    const empties = Math.max(0, slotsOf(b) - slots.length);
    const keepL = sheet.querySelector('.w1-col.crate .w1-grid')?.scrollTop ?? 0;
    const keepR = sheet.querySelector('.w1-col.bag .w1-grid')?.scrollTop ?? 0;
    const crateTiles = slots
      .map((s) => (s.uid ? tileUid(s, 'take', canTake) : tilePlain(s.id, s.qty, 'take', canTake)))
      .join('');
    const bagTiles = [...bagPlain.map((s) => tilePlain(s.id, s.qty, 'put', canPut)), ...bagUid.map((s) => tileUid(s, 'put', canPut))].join('');
    sheet.innerHTML = `
      <div class="w1-head">
        <h3>📦 ${L('Ящик', 'Crate')}</h3>
        <span class="w1-owner">${L('Владелец', 'Owner')}: ${esc(owner)}</span>
        <span class="w1-access a-${access}" data-w1-access>${ACCESS_ICON[access]} ${esc(accessLabel(access))}</span>
        ${b.owner === g.state.activeId ? `<button type="button" class="w1-q" data-w1-shop>🏪 ${shopOf(b) ? L('Лавка', 'Stall') : L('Открыть лавку', 'Open stall')}</button>` : ''}
        <button type="button" class="w1-x" data-w1-close aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="w1-body">
        <section class="w1-col crate"><h4>${L('В ящике', 'In the crate')} <i>${slots.length}/${slotsOf(b)}</i></h4>
          <div class="w1-grid">${crateTiles}${Array.from({ length: empties }, () => '<span class="w1-tile empty"></span>').join('')}</div>
          ${canTake ? '' : `<p class="w1-note">${esc(denyText(g, b, 'store_take'))}</p>`}
        </section>
        <section class="w1-col bag"><h4>${L('Сумка', 'Bag')}</h4>
          <div class="w1-grid">${bagTiles || `<p class="w1-note">${L('В сумке пусто', 'Your bag is empty')}</p>`}</div>
          ${canPut ? '' : `<p class="w1-note">${esc(denyText(g, b, 'store_put'))}</p>`}
        </section>
      </div>
      <div class="w1-foot">
        <span>${L('За раз', 'Per tap')}:</span>
        ${(['1', '10', 'all'] as const).map((m) => `<button type="button" class="w1-q${qtyMode === m ? ' on' : ''}" data-w1-qty="${m}">${m === 'all' ? L('Все', 'All') : m}</button>`).join('')}
        <em>${L('Нажми на предмет, чтобы переложить', 'Tap an item to move it')}</em>
      </div>`;
    const lg = sheet.querySelector('.w1-col.crate .w1-grid');
    const rg = sheet.querySelector('.w1-col.bag .w1-grid');
    if (lg) lg.scrollTop = keepL;
    if (rg) rg.scrollTop = keepR;
  }

  function close(): void {
    openUid = null;
    sig = '';
    sheet.hidden = true;
  }

  sheet.addEventListener('click', (e) => {
    const g = getGame();
    const el = e.target as HTMLElement;
    if (el.closest('[data-w1-close]')) return close();
    const q = el.closest('[data-w1-qty]') as HTMLElement | null;
    if (q) {
      qtyMode = q.dataset.w1Qty as typeof qtyMode;
      sig = '';
      return;
    }
    const b = find(g, openUid);
    if (!b) return close();
    if (el.closest('[data-w1-shop]')) { // ==== LEAD ==== G-3 owner: open the crate as a stall / go to the stall window
      if (!shopOf(b)) g.command({ type: 'shopOpen', uid: b.uid, txId: txId(g.state.activeId) } as never);
      else {
        close();
        window.dispatchEvent(new CustomEvent('tf:shop', { detail: b.uid }));
      }
      return;
    }
    const putu = el.closest('[data-w1-putu]') as HTMLElement | null;
    if (putu) return moveUid(g, b, 'put', putu.dataset.w1Putu!);
    const takeu = el.closest('[data-w1-takeu]') as HTMLElement | null;
    if (takeu) return moveUid(g, b, 'take', takeu.dataset.w1Takeu!);
    const put = el.closest('[data-w1-put]') as HTMLElement | null;
    if (put) return movePlain(g, b, 'put', put.dataset.w1Put!);
    const take = el.closest('[data-w1-take]') as HTMLElement | null;
    if (take) movePlain(g, b, 'take', take.dataset.w1Take!);
  });
  chip.addEventListener('click', () => {
    const c = nearestCrate(getGame());
    if (c) api.open(c.uid);
  });
  window.addEventListener('tf:crate', (e) => api.open((e as CustomEvent<string>).detail));

  const api: CrateUi = {
    open(uid) {
      const g = getGame();
      const b = find(g, uid);
      if (!b) return;
      const d = Math.hypot(b.x - g.state.player.position.x, b.z - g.state.player.position.z);
      if (d > CONTAINER_REACH) return localToast(L('Подойдите ближе к ящику', 'Step closer to the crate'));
      openUid = uid;
      sig = '';
    },
    update(g) {
      const st = g.state;
      if (openUid) {
        const b = find(g, openUid);
        const far = b ? Math.hypot(b.x - st.player.position.x, b.z - st.player.position.z) > CONTAINER_REACH + 0.5 : true;
        if (!b || far) {
          if (b) localToast(L('Вы отошли от ящика', 'You walked away from the crate'));
          close();
        } else if (st.panel) {
          sheet.hidden = true;
        } else {
          sheet.hidden = false;
          render(g, b);
        }
      }
      const near = nearestCrate(g);
      const show = !!near && !openUid && !st.panel && !st.story?.card;
      chip.hidden = !show;
      if (show) {
        const label = `📦 ${L('Открыть ящик', 'Open crate')}`;
        if (chip.textContent !== label) chip.textContent = label;
      }
    },
  };
  return api;
}
