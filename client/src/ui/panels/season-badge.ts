/**
 * G132: Florida season chip under the minimap (ITEMS I9 ask).
 * Wet = better crop grades; dry = weaker. Hidden on Moontrail (no season cycle).
 */
import type { Game } from '@shared/types.ts';
import { getLocale, t } from '../../i18n';
import { esc } from './text.ts';

export interface SeasonBadgeUi {
  update(game: Game): void;
}

export function mountSeasonBadge(root: HTMLElement): SeasonBadgeUi {
  const el = document.createElement('div');
  el.id = 'tf-season';
  el.className = 'tf-season';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  // Prefer the minimap wrap so the chip tracks collapse / child layout.
  const host = root.querySelector('#minimapWrap') ?? root;
  host.append(el);
  let sig = '';

  return {
    update(g) {
      const st = g.state;
      if (st.mapId !== 'florida') {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const season = st.season === 'wet' ? 'wet' : 'dry';
      const next = `${getLocale()}:${season}`;
      if (next === sig && !el.hidden) return;
      sig = next;
      el.hidden = false;
      el.dataset.season = season;
      el.classList.toggle('wet', season === 'wet');
      el.classList.toggle('dry', season === 'dry');
      const ico = season === 'wet' ? '🌧' : '☀';
      el.innerHTML = `<span class="tf-season-ico" aria-hidden="true">${ico}</span>${esc(t('hud.season.' + season))}`;
    },
  };
}
