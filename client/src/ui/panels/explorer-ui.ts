/**
 * T-5 stage 5: picture-only G6 "Little Explorer" games next to the old O1 mini-games. While `panel === 'minigames'` a row of
 * three 88px picture buttons is appended to #panel; a finished session sends the same `storyMini` command the old games do,
 * so the family museum slot fills identically. Opt-out of the old UI is not needed, both stay.
 */
import type { Game } from '@shared/types.ts';
import { assetUrl } from '../art';
import { EXPLORER_IDS, explorerDone, type ExplorerId, type ExplorerResultLike } from './explorer-model.ts';
import { L } from './text.ts';
import { playG6Sfx } from '../../g6-sfx';

export interface ExplorerUi {
  update(game: Game): void;
}

const ICON: Record<ExplorerId, string> = { fireflies: '✨', garden: '🌱', pet: '🐾' };

export function mountExplorerUi(panelEl: HTMLElement, getGame: () => Game): ExplorerUi {
  let open = false;

  async function start(id: ExplorerId): Promise<void> {
    if (open) return;
    open = true;
    try {
      const m = await import('../../g6/explorer.ts');
      const game = getGame();
      m.bindExplorer({
        root: document.body,
        asset: (p) => assetUrl(p),
        pet: game.state.pet.id === 'luna' ? 'Luna' : 'Bagel',
        sound: (name) => playG6Sfx(getGame().state, name, 0.35),
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        onExit: () => {
          open = false;
        },
      });
      const results: ExplorerResultLike[] = [];
      let sent = false;
      m.playExplorer(id, (r) => {
        results.push(r);
        if (!sent && explorerDone(id, results)) {
          sent = true;
          getGame().command({ type: 'storyMini', id });
        }
      });
    } catch {
      open = false;
    }
  }

  return {
    update(game) {
      if (game.state.panel !== 'minigames') return;
      if (panelEl.querySelector('#g6-explorer')) return;
      const row = document.createElement('div');
      row.id = 'g6-explorer';
      row.className = 'g6-explorer';
      const label: Record<ExplorerId, string> = {
        fireflies: L('Светлячки', 'Fireflies'),
        garden: L('Садик', 'Garden'),
        pet: L('Питомец', 'Pet'),
      };
      row.innerHTML =
        `<small>${L('Картинки, без слов', 'Picture games, no words')}</small>` +
        EXPLORER_IDS.map((id) => `<button type="button" data-g6x="${id}" aria-label="${label[id]}">${ICON[id]}</button>`).join('');
      row.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest('[data-g6x]') as HTMLElement | null;
        if (b) void start(b.dataset.g6x as ExplorerId);
      });
      const x = panelEl.querySelector(':scope > button[data-x]');
      if (x) panelEl.insertBefore(row, x);
      else panelEl.append(row);
    },
  };
}
