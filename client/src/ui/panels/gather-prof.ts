/**
 * G119: small profession rank badge next to the gather action hint (ITEMS I8 ask).
 * Own overlay — does not touch Lead's gatherBar HTML (rewritten every frame).
 */
import type { Game } from '@shared/types.ts';
import { GATHER_PROF, PROF_GATHER, profRank, type Profession } from '@shared/professions.ts';
import { getLocale, t } from '../../i18n';
import { esc } from './text.ts';

const ICON: Record<Profession, string> = {
  smith: '⚒️',
  tailor: '🧵',
  woodcutter: '🪓',
  miner: '⛏️',
  forager: '🌿',
};

export interface GatherProfUi {
  update(game: Game): void;
}

export function mountGatherProf(root: HTMLElement): GatherProfUi {
  const el = document.createElement('div');
  el.id = 'tf-gather-prof';
  el.className = 'tf-gather-prof';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  root.append(el);
  let sig = '';

  return {
    update(g) {
      const id = g.state.nearResourceId;
      if (!id || g.state.panel || g.state.dialog) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const n = g.state.resources.find((r) => r.id === id);
      if (!n || n.hp <= 0) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const p = GATHER_PROF[n.kind];
      if (!p) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const rank = profRank(g.state, p);
      const pct = Math.round(rank * PROF_GATHER * 100);
      // ITEMS I11: locale must be in the cache key or a live RU↔EN switch keeps the old words
      const next = `${getLocale()}:${p}:${rank}:${n.kind}`;
      if (next === sig && !el.hidden) return;
      sig = next;
      el.hidden = false;
      el.dataset.prof = p;
      el.dataset.rank = String(rank);
      const speed = pct > 0 ? ` · +${pct}%` : '';
      el.innerHTML = `<span class="tf-gather-prof-ico">${ICON[p]}</span><b>${esc(t('prof.' + p))}</b> · ${esc(t('prof.rank'))} ${rank}/5${speed}`;
    },
  };
}
