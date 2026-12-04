/**
 * T-23 W1 client: the crate. A "Open crate" chip appears within reach (4.5 m) of a crate; the sheet shows the crate (12 stacks)
 * next to the bag. One tap moves a stack (1 / 10 / all). Every tap carries its own txId (E1 pattern), so a double tap or a
 * network replay moves things once. Rights are pre-checked with the shared `can()` so the player gets a reason, not silence.
 */
import type { Game, PlacedBuild } from '@shared/types.ts';
import { CONTAINER_REACH, CONTAINER_SLOTS, CONTAINER_STACK_MAX, contentsOf, isContainer } from '@shared/container.ts';
import { accessOf, can, roleOf, type Access } from '@shared/rights.ts';
import { gi } from '../gicon';
import { L, esc, localToast, memberName, nameOf, txId } from './text.ts';
import { rightsView } from './rights-view.ts';

export interface CrateUi {
  update(game: Game): void;
  open(uid: string): void;
}

export const ACCESS_ICON: Record<Access, string> = { personal: '🔒', family: '👪', public: '🌐' };
export const accessLabel = (a: Access): string => (a === 'personal' ? L('Только я', 'Only me') : a === 'family' ? L('Семья', 'Family') : L('Все', 'Everyone'));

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

  function move(g: Game, b: PlacedBuild, dir: 'put' | 'take', item: string): void {
    const act = dir === 'put' ? 'store_put' : 'store_take';
    if (!can(rightsView(g.state), g.state.activeId, act, b)) return localToast(denyText(g, b, act));
    const have = dir === 'put' ? (g.state.inventory.find((s) => s.id === item)?.qty ?? 0) : (contentsOf(b).find((s) => s.id === item)?.qty ?? 0);
    let n = qtyMode === '1' ? 1 : qtyMode === '10' ? 10 : have;
    n = Math.min(n, have);
    if (n <= 0) return;
    if (dir === 'put') {
      const row = contentsOf(b).find((s) => s.id === item);
      if (!row && contentsOf(b).length >= CONTAINER_SLOTS) return localToast(L('Ящик полон: 12 из 12 ячеек', 'The crate is full: 12 of 12 slots'));
      const room = CONTAINER_STACK_MAX - (row?.qty ?? 0);
      if (room <= 0) return localToast(L('Эта стопка уже полная', 'That stack is already full'));
      n = Math.min(n, room);
    }
    g.command({ type: dir === 'put' ? 'containerPut' : 'containerTake', uid: b.uid, item, qty: n, txId: txId(g.state.activeId) });
  }

  function tile(id: string, qty: number, kind: 'put' | 'take', ok: boolean): string {
    return `<button type="button" class="w1-tile${ok ? '' : ' off'}" data-w1-${kind}="${esc(id)}" aria-label="${esc(nameOf(id))} ${qty}">${gi(id)}<b>${qty}</b><small>${esc(nameOf(id))}</small></button>`;
  }

  function render(g: Game, b: PlacedBuild): void {
    const access = accessOf(b);
    const canPut = can(rightsView(g.state), g.state.activeId, 'store_put', b);
    const canTake = can(rightsView(g.state), g.state.activeId, 'store_take', b);
    const slots = contentsOf(b);
    const bag = g.state.inventory.filter((s) => s.qty > 0);
    const owner = b.owner ? memberName(g.state, b.owner) : L('ничей', 'nobody');
    const next = [b.uid, access, owner, canPut, canTake, qtyMode, slots.map((s) => `${s.id}:${s.qty}`).join(','), bag.map((s) => `${s.id}:${s.qty}`).join(',')].join('|');
    if (next === sig) return;
    sig = next;
    const empties = Math.max(0, CONTAINER_SLOTS - slots.length);
    const keepL = sheet.querySelector('.w1-col.crate .w1-grid')?.scrollTop ?? 0;
    const keepR = sheet.querySelector('.w1-col.bag .w1-grid')?.scrollTop ?? 0;
    sheet.innerHTML = `
      <div class="w1-head">
        <h3>📦 ${L('Ящик', 'Crate')}</h3>
        <span class="w1-owner">${L('Владелец', 'Owner')}: ${esc(owner)}</span>
        <span class="w1-access a-${access}" data-w1-access>${ACCESS_ICON[access]} ${esc(accessLabel(access))}</span>
        <button type="button" class="w1-x" data-w1-close aria-label="${L('Закрыть', 'Close')}">✕</button>
      </div>
      <div class="w1-body">
        <section class="w1-col crate"><h4>${L('В ящике', 'In the crate')} <i>${slots.length}/${CONTAINER_SLOTS}</i></h4>
          <div class="w1-grid">${slots.map((s) => tile(s.id, s.qty, 'take', canTake)).join('')}${Array.from({ length: empties }, () => '<span class="w1-tile empty"></span>').join('')}</div>
          ${canTake ? '' : `<p class="w1-note">${esc(denyText(g, b, 'store_take'))}</p>`}
        </section>
        <section class="w1-col bag"><h4>${L('Сумка', 'Bag')}</h4>
          <div class="w1-grid">${bag.length ? bag.map((s) => tile(s.id, s.qty, 'put', canPut)).join('') : `<p class="w1-note">${L('В сумке пусто', 'Your bag is empty')}</p>`}</div>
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
    const put = el.closest('[data-w1-put]') as HTMLElement | null;
    if (put) return move(g, b, 'put', put.dataset.w1Put!);
    const take = el.closest('[data-w1-take]') as HTMLElement | null;
    if (take) move(g, b, 'take', take.dataset.w1Take!);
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
