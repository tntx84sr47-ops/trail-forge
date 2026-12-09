/**
 * HORSE-2 stage 4b (LEAD, T-44): the row of bond moves above the mount bar. Only the moves the horse knows are drawn, only
 * while riding, no panel / story scene over it. Icon + short word, 48 px tall, touch-first at 956x440. Family: no costs shown.
 */
import type { Game } from '@shared/types.ts';
import { riddenHorse } from '@shared/horse-aa.ts';
import { knownMoves, moveBlock, moveNow, type HorseMove } from '@shared/horse-skills.ts';
import { L } from './text.ts';

const LABEL: Record<HorseMove, [string, string, string]> = {
  skid: ['🛑', 'Тормоз', 'Brake'],
  drift: ['↪', 'Занос', 'Drift'],
  rear: ['🐴', 'Свечка', 'Rear'],
  piaffe: ['✨', 'Пьяффе', 'Piaffe'],
};

export interface HorseMovesUi { update(game: Game): void }

export function mountHorseMoves(root: HTMLElement, getGame: () => Game): HorseMovesUi {
  const row = document.createElement('div');
  row.id = 'tf-horse-moves';
  row.className = 'tf-horse-moves';
  row.hidden = true;
  root.appendChild(row);
  let sig = '';
  row.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-move]') as HTMLElement | null;
    if (!b) return;
    e.stopPropagation();
    getGame().command({ type: 'horseMove', move: b.dataset.move as HorseMove });
  });
  return {
    update(g) {
      const h = riddenHorse(g.state);
      const hide = !g.state.player.mounted || !h || !!g.state.panel || !!g.state.dialog || !!g.state.quests?.scenes?.length;
      const list = hide ? [] : knownMoves(h);
      const bar = document.getElementById('tf-horse-aa');
      if (bar && !bar.hidden) row.style.bottom = `${Math.round(window.innerHeight - bar.getBoundingClientRect().top + 6)}px`; // sits right above the bar, whatever its height
      else row.style.bottom = '';
      if (!list.length) { if (!row.hidden) { row.hidden = true; row.innerHTML = ''; sig = ''; } return; }
      const now = moveNow(h);
      const next = [L('ru', 'en'), ...list.map((m) => `${m}${moveBlock(g.state, m) ? 0 : 1}${now === m ? 1 : 0}`)].join('|');
      if (next === sig) return;
      sig = next;
      row.hidden = false;
      row.innerHTML = list
        .map((m) => {
          const [ic, ru, en] = LABEL[m];
          const off = moveBlock(g.state, m) !== null;
          return `<button type="button" data-move="${m}"${off ? ' disabled' : ''} class="${now === m ? 'hot' : ''}" aria-label="${L(ru, en)}"><b>${ic}</b><span>${L(ru, en)}</span></button>`;
        })
        .join('');
    },
  };
}
