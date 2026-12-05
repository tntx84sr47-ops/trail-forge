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

function preyDist(s: GameState, id: string): number | null {
  const pos = id === s.activeId ? s.player.position : s.slices[id]?.player.position;
  if (!pos) return null;
  return Math.hypot(pos.x - s.player.position.x, pos.z - s.player.position.z);
}

/** Nearby adult haulers within STEAL_R (+0.5 m chip slack), nearest first. */
function nearPrey(s: GameState): { id: string; dist: number }[] {
  if (s.familyMode) return [];
  const me = s.players[s.activeId];
  if (!me || me.profile !== 'adult') return [];
  if (s.market?.packs?.[s.activeId]) return [];
  const packs = s.market?.packs ?? {};
  const out: { id: string; dist: number }[] = [];
  for (const id of Object.keys(packs)) {
    if (id === s.activeId) continue;
    const vic = s.players[id];
    if (!vic?.online || vic.profile !== 'adult') continue;
    const d = preyDist(s, id);
    if (d === null || d > STEAL_R + 0.5) continue;
    out.push({ id, dist: d });
  }
  out.sort((a, b) => a.dist - b.dist);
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
      prey: prey.map((p) => [p.id, packs[p.id]?.key, packs[p.id]?.qty, Math.round(p.dist * 10) / 10]),
      mine: !!packs[s.activeId],
    });
    if (next === sig) return;
    sig = next;

    const rows = prey
      .map(({ id, dist }) => {
        const p = packs[id]!;
        const m = Math.round(dist * 10) / 10;
        return `<div class="tf-steal-row" data-from="${esc(id)}" data-dist="${m}">
          <span>${gi(p.key)} <b>${esc(memberName(s, id))}</b> · ${esc(nameOf(p.key))} ×${p.qty} · ${m} ${L('м', 'm')}</span>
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
      const nearM = prey[0] ? Math.round(prey[0].dist * 10) / 10 : 0;
      chip.textContent =
        prey.length === 1
          ? L(`Отобрать · ${nearM} м`, `Steal · ${nearM} m`)
          : L(`Отобрать (${prey.length}) · ${nearM} м`, `Steal (${prey.length}) · ${nearM} m`);
      chip.dataset.dist = show ? String(nearM) : '';
      chip.dataset.n = show ? String(prey.length) : '';
      chip.hidden = !(show && sheet.hidden);
      if (open) {
        if (!show) close();
        else render(g);
      }
    },
  };
}
