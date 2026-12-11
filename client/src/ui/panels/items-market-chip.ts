/**
 * ITEMS W2-07 s7: «🪙 Market» in the village near-action column (with Post / Board / Sawmill / Workshops).
 * Before, the village market opened only from ☰ Menu → Trade → Market, and the one hint (a 4.5 s toast, once per
 * session) said «Menu → Market». A new player standing in a village with a full bag saw no way to sell.
 */
import type { Game } from '@shared/types.ts';
import { marketNear } from '@shared/market.ts';
import { L } from './text.ts';

export function mountMarketChip(root: HTMLElement, getGame: () => Game): { update(g: Game): void } {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-market-chip';
  chip.className = 'tf-site-chip';
  chip.hidden = true;
  root.append(chip);
  chip.addEventListener('click', () => {
    const g = getGame();
    if (marketNear(g.state)) g.command({ type: 'openPanel', panel: 'market' });
  });
  let label = '';
  return {
    update(g: Game) {
      const want = !!marketNear(g.state) && g.state.panel === null;
      if (chip.hidden === want) chip.hidden = !want;
      const txt = `🪙 ${L('Рынок', 'Market')}`;
      if (txt !== label) chip.textContent = label = txt;
      const dock = document.getElementById('tf-near-dock');
      if (dock && chip.parentElement !== dock) {
        dock.prepend(chip); // first: selling is the first thing a village is for
        chip.classList.add('tf-near-dock-chip');
      }
    },
  };
}
