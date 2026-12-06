/**
 * G206: calendar liveops chip above the minimap (harvest / lantern / storm).
 */
import type { Game } from '@shared/types.ts';
import { seasonalBias } from '@shared/liveops/seasonal-bias.ts';
import { liveopsChipText, seasonalLiveopsChip } from '@shared/liveops/seasonal-chip.ts';
import { getLocale } from '../../i18n';

export interface LiveopsBadgeUi {
  update(game: Game): void;
}

export function mountLiveopsBadge(root: HTMLElement): LiveopsBadgeUi {
  const el = document.createElement('div');
  el.id = 'tf-liveops';
  el.className = 'tf-liveops';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  const host = root.querySelector('#minimapWrap') ?? root;
  host.append(el);
  let sig = '';

  return {
    update(g) {
      const bias = seasonalBias(Date.now(), g.state.mapId);
      const chip = seasonalLiveopsChip(bias);
      const loc = getLocale() === 'ru' ? 'ru' : 'en';
      const next = chip ? `${loc}|${chip.sig}` : '';
      if (next === sig) return;
      sig = next;
      if (!chip) {
        el.hidden = true;
        el.textContent = '';
        el.removeAttribute('data-kind');
        return;
      }
      el.hidden = false;
      el.dataset.kind = chip.kind;
      el.className = `tf-liveops ${chip.kind}`;
      el.textContent = liveopsChipText(chip, loc);
    },
  };
}
