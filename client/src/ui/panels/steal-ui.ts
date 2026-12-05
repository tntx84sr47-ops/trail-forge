/**
 * G23: Hardcore pack steal chip — packSteal when an adult with a pack is within STEAL_R.
 * Hidden in Family worlds; never invents prices — only transfers market.packs ownership.
 */
import type { Game, GameState } from '@shared/types.ts';
import { STEAL_R } from '@shared/market.ts';
import { gi } from '../gicon';
import { L, esc, localToast, nameOf, memberName, txId } from './text.ts';

export interface StealUi {
  update(game: Game): void;
}

function nearPrey(s: GameState): string[] {
  if (s.familyMode) return [];
  const me = s.players[s.activeId];
  if (!me || me.profile !== 'adult') return [];
  if (s.market?.packs?.[s.activeId]) return [];
  const packs = s.market?.packs ?? {};
  const out: string[] = [];
  for (const id of Object.keys(packs)) {
    if (id === s.activeId) continue;
    const vic = s.players[id];
    if (!vic?.online || vic.profile !== 'adult') continue;
    const pos = id === s.activeId ? s.player.position : s.slices[id]?.player.position;
    if (!pos) continue;
    if (Math.hypot(pos.x - s.player.position.x, pos.z - s.player.position.z) <= STEAL_R + 0.5) out.push(id);
  }
  return out;
}

export function mountStealUi(root: HTMLElement, getGame: () => Game): StealUi {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-steal-chip';
  chip.className = 'tf-steal-chip';
  chip.hidden = true;
  const sheet = document.createElement('div');
  sheet.id = 'tf-steal';
  sheet.className = 'tf-steal';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  root.append(chip, sheet);

  let open = false;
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
    const el = (ev.target as HTMLElement).closest('[data-st]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const act = el.dataset.st!;
    if (act === 'x') return close();
    if (act === 'steal') {
      const from = el.dataset.id!;
      const ok = g.command({ type: 'packSteal', from, txId: txId(g.state.activeId) });
      if (!ok) localToast(L('Не удалось отобрать', 'Could not steal pack'));
      else localToast(L('Тюк отобран', 'Pack stolen'));
      sig = '';
      return render(g);
    }
  });

  function render(g: Game): void {
    if (!open) return;
    const s = g.state;
    if (s.familyMode) return close();
    const prey = nearPrey(s);
    if (prey.length === 0) return close();
    const packs = s.market?.packs ?? {};
    const next = JSON.stringify({
      prey: prey.map((id) => [id, packs[id]?.key, packs[id]?.qty]),
      mine: !!packs[s.activeId],
    });
    if (next === sig) return;
    sig = next;

    const rows = prey
      .map((id) => {
        const p = packs[id]!;
        return `<div class="tf-steal-row" data-from="${esc(id)}">
          <span>${gi(p.key)} <b>${esc(memberName(s, id))}</b> · ${esc(nameOf(p.key))} ×${p.qty}</span>
          <button type="button" data-st="steal" data-id="${esc(id)}">${L('Отобрать', 'Steal')}</button>
        </div>`;
      })
      .join('');

    sheet.innerHTML = `
      <div class="tf-steal-head">
        <h3>⚠ ${L('Отобрать тюк', 'Steal pack')}</h3>
        <span>${L('Hardcore', 'Hardcore')}</span>
        <button type="button" class="tf-steal-x" data-st="x" aria-label="close">✕</button>
      </div>
      <div class="tf-steal-scroll">
        <p class="tf-steal-note">${L(
          'Только Hardcore. В Family отобрать нельзя. Нужен взрослый рядом (≤2.5 м).',
          'Hardcore only. Family never allows this. Need an adult within 2.5 m.',
        )}</p>
        ${rows}
      </div>`;
  }

  return {
    update(g) {
      const prey = nearPrey(g.state);
      const show = !g.state.familyMode && prey.length > 0;
      chip.textContent = L(`Отобрать (${prey.length})`, `Steal (${prey.length})`);
      chip.hidden = !(show && sheet.hidden);
      if (open) {
        if (!show) close();
        else render(g);
      }
    },
  };
}
