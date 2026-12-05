/**
 * G149: always-visible coin wallet in the top bar (owner: money nowhere on HUD).
 */
import type { Game } from '@shared/types.ts';
import { t } from '../../i18n';
import { gi } from '../gicon';

export interface HudWalletUi {
  update(game: Game): void;
}

export function mountHudWallet(root: HTMLElement): HudWalletUi {
  const brand = root.querySelector('.brand-block') || root.querySelector('header.topbar');
  let el = root.querySelector('#tf-coins') as HTMLElement | null;
  if (!el) {
    el = document.createElement('div');
    el.id = 'tf-coins';
    el.className = 'tf-coins';
    el.setAttribute('aria-live', 'polite');
    brand?.appendChild(el);
  }
  let lastC = -1;
  let lastS = -1;
  return {
    update(g) {
      const n = Math.floor(g.state.coins ?? 0);
      const score = Math.floor(g.state.captureScore ?? 0);
      if (n === lastC && score === lastS && el!.childElementCount) return;
      lastC = n;
      lastS = score;
      el!.innerHTML = `<span class="tf-coins-ico" aria-hidden="true">${gi('coins') || '🪙'}</span><b>${n}</b><small>${t('market.coins')}</small><span class="tf-coins-sep">·</span><small>${t('hud.score')} ${score}</small>`;
      el!.title = `${n} ${t('market.coins')}`;
    },
  };
}
