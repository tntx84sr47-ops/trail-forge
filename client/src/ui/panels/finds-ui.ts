/**
 * T-33 T33a — at an unclaimed region find (shared/world/region-packs.ts) one chip joins the left near-action column:
 * the action and the find's own line ("📷 Take the first family photograph among the ferns."). Tap = claim it for the
 * whole family (host command 'regionFind'). Hidden on horseback and while a window is open.
 */
import type { Game } from '@shared/types.ts';
import { findAt, type FindAction } from '@shared/world/region-packs.ts';
import { roadsideCtx } from '../../render/world2/roadside-mesh.ts';
import { windowOpen } from './boat-ui.ts';
import { loc } from './text.ts';
import { mountRegionCard } from './region-card.ts';

const ICON: Record<FindAction, string> = { photo: '📷', observe: '👀', inspect: '🔍', vignette: '✨', rest: '🌿' };

export function mountFindsUi(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    .tf-find-chip[hidden] { display: none !important; }
    .tf-find-chip { pointer-events: auto; min-height: 40px; max-width: min(46vw, 420px); padding: 4px 12px; border-radius: 18px; border: 1px solid #e0a46a; background: #5a3220; color: #fff4e2;
      font: 700 14px Outfit, system-ui, sans-serif; text-align: left; line-height: 1.2; box-shadow: 0 4px 16px rgba(0,0,0,.5); touch-action: manipulation;
      position: fixed; left: max(8px, env(safe-area-inset-left)); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 290px); z-index: 18;
      overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  `;
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-find-chip';
  chip.className = 'tf-find-chip';
  chip.hidden = true;
  root.append(style, chip);
  chip.addEventListener('click', () => {
    getGame().command({ type: 'regionFind' });
  });
  const regionCard = mountRegionCard(root, getGame); // T33f
  let sig = '';
  let tick = 0;
  return {
    update(game) {
      regionCard.update(game);
      if (++tick % 6 !== 0 && sig) return;
      const dock = document.getElementById('tf-near-dock');
      if (dock && chip.parentElement !== dock) {
        dock.appendChild(chip);
        chip.classList.add('tf-near-dock-chip');
      }
      const c = roadsideCtx(game);
      const p = game.state.player.position;
      const f = c && !game.state.player.mounted ? findAt(game.state, c, p.x, p.z) : null;
      const covered = windowOpen(game);
      const next = `${f?.id ?? ''}|${loc()}|${covered}`;
      if (next === sig) return;
      sig = next;
      chip.hidden = !f || covered;
      if (!f) return;
      chip.textContent = `${ICON[f.action]} ${loc() === 'ru' ? f.ru : f.en}`;
    },
  };
}
