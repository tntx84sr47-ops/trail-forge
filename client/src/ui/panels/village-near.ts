/**
 * G134: chip under the minimap when a village is within 40 m (WORLD ask).
 * Same radius as the minimap → village panel tap, so the tap is discoverable.
 */
import type { Game } from '@shared/types.ts';
import { getLocale, t } from '../../i18n';
import { esc } from './text.ts';

const REACH = 40;

export interface VillageNearUi {
  update(game: Game): void;
}

export function mountVillageNear(root: HTMLElement): VillageNearUi {
  const el = document.createElement('div');
  el.id = 'tf-village-near';
  el.className = 'tf-village-near';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  const host = root.querySelector('#minimapWrap') ?? root;
  host.append(el);
  let sig = '';

  return {
    update(g) {
      const st = g.state;
      const p = st.player.position;
      let best: { id: string; name: string; d: number } | null = null;
      for (const v of st.villages) {
        const d = Math.hypot(v.center.x - p.x, v.center.z - p.z);
        if (d >= REACH) continue;
        if (!best || d < best.d) {
          const name = getLocale() === 'ru' ? v.name.ru : v.name.en;
          best = { id: v.id, name, d };
        }
      }
      if (!best) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const next = `${getLocale()}:${best.id}`;
      if (next === sig && !el.hidden) return;
      sig = next;
      el.hidden = false;
      el.dataset.village = best.id;
      el.innerHTML = `<span class="tf-village-near-ico" aria-hidden="true">🏘</span><b>${esc(best.name)}</b> · ${esc(t('hud.village_near'))}`;
    },
  };
}
