/**
 * ITEMS W2-07 s7: «🪙 Market» in the village near-action column (with Post / Board / Sawmill / Workshops).
 * Before, the village market opened only from ☰ Menu → Trade → Market, and the one hint (a 4.5 s toast, once per
 * session) said «Menu → Market». A new player standing in a village with a full bag saw no way to sell.
 */
import type { Game } from '@shared/types.ts';
import { marketNear } from '@shared/market.ts';
import { L } from './text.ts';
import { ensureItemsCss } from './items-art.ts';

/** I-H4: the exchange-book chip (book-ui.ts) sat alone in the right corner under the minimap, and the corner rule (panels.css,
 *  LEAD #519) hides it whenever the Haul chip shows — which is always in a hub village now, so the exchange had no button there.
 *  It joins the village column right after «🪙 Market», with its own look (the corner class is dropped there). */
const DOCK_CSS = `#tf-near-dock > #tf-book-chip { min-height: 40px; padding: 4px 14px; border-radius: 999px; border: 1px solid #7aa7e6; background: #243a5a; color: #e8f0ff; font: 700 14px Outfit, system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0,0,0,.5); touch-action: manipulation; }
#tf-near-dock > #tf-book-chip[hidden], #tf-near-dock > #tf-book-chip.tf-dock-off { display: none !important; }`;
function dockBook(dock: HTMLElement, after: HTMLElement, windowOpen: boolean): void {
  const book = document.getElementById('tf-book-chip');
  if (!book) return;
  if (book.parentElement !== dock || book.previousElementSibling !== after) after.after(book);
  if (book.classList.contains('tf-book-chip')) {
    book.classList.remove('tf-book-chip');
    book.classList.add('tf-near-dock-chip');
  }
  book.classList.toggle('tf-dock-off', windowOpen); // like «🪙 Market»: the column sits over an open window's buttons
}

export function mountMarketChip(root: HTMLElement, getGame: () => Game): { update(g: Game): void } {
  ensureItemsCss('items-book-dock-css', DOCK_CSS);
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
      if (dock) dockBook(dock, chip, g.state.panel !== null); // I-H4
    },
  };
}
