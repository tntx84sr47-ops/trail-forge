/**
 * G139: Family-mode tip when purple murk / mistlings circle nearby.
 * Owner: "фиолетовые монстры… убить нельзя" — they drain stamina; calm with dart/net/lasso or light.
 */
import type { Game } from '@shared/types.ts';
import { getLocale, t } from '../../i18n';
import { esc } from './text.ts';

const REACH = 18;
const MURK_IDS = new Set(['mist_wisp', 'shadow_leaper', 'murk_slug']);

export interface MurkTipUi {
  update(game: Game): void;
}

export function mountMurkTip(root: HTMLElement): MurkTipUi {
  const el = document.createElement('div');
  el.id = 'tf-murk-tip';
  el.className = 'tf-murk-tip';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  root.append(el);
  let sig = '';
  let shownFor = '';

  return {
    update(g) {
      const st = g.state;
      if (!st.familyMode || st.panel || st.dialog) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const p = st.player.position;
      let best: { id: string; d: number } | null = null;
      for (const m of st.combat?.mobs ?? []) {
        if (m.mode === 'calmed' || m.mode === 'dissolve' || m.mode === 'sleep') continue;
        if (!MURK_IDS.has(m.id)) continue;
        const d = Math.hypot(m.x - p.x, m.z - p.z);
        if (d > REACH) continue;
        if (!best || d < best.d) best = { id: m.id, d };
      }
      if (!best) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      // One tip per encounter wave (uid set changes) — avoid toast spam while they circle
      const next = `${getLocale()}:${best.id}`;
      if (next === sig && !el.hidden) return;
      sig = next;
      if (shownFor !== best.id) shownFor = best.id;
      el.hidden = false;
      const nameKey = `mob.${best.id}`;
      const name = t(nameKey);
      const who = name === nameKey ? t('mob.murk_generic') : name;
      el.innerHTML =
        `<span class="tf-murk-tip-ico" aria-hidden="true">💜</span>` +
        `<b>${esc(who)}</b> · ${esc(t('hud.murk_tip'))}`;
    },
  };
}
