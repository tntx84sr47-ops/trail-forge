/**
 * G139: on-screen Mount / Dismount when a tamed horse is ready.
 * Owner: lasso toast said "caught" then nothing — Mount lived only in the pause menu as «Седло».
 */
import type { Game } from '@shared/types.ts';
import { getLocale, t } from '../../i18n';
import { esc } from './text.ts';

const SHOW_R = 160;

export interface MountPromptUi {
  update(game: Game): void;
}

export function mountMountPrompt(root: HTMLElement, getGame: () => Game): MountPromptUi {
  const el = document.createElement('button');
  el.id = 'tf-mount';
  el.type = 'button';
  el.className = 'tf-mount';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  root.append(el);
  let sig = '';

  const fire = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const g = getGame();
    if (g.state.player.mounted) g.command({ type: 'dismount' });
    else g.command({ type: 'mount' });
  };
  el.addEventListener('pointerdown', fire);
  el.addEventListener('click', fire);

  return {
    update(g) {
      if (g.state.panel || g.state.dialog) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const st = g.state;
      const p = st.player.position;
      const mounted = !!st.player.mounted;
      let near = false;
      if (mounted) near = true;
      else {
        for (const h of st.horses) {
          if (!h.tamed || h.mounted) continue;
          if (Math.hypot(h.x - p.x, h.z - p.z) <= SHOW_R) {
            near = true;
            break;
          }
        }
      }
      if (!near) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const label = mounted ? t('btn.dismount') : t('btn.mount');
      const next = `${getLocale()}:${mounted ? 'off' : 'on'}`;
      if (next === sig && !el.hidden) return;
      sig = next;
      el.hidden = false;
      el.setAttribute('aria-label', label);
      el.classList.toggle('mounted', mounted);
      el.classList.toggle('pulse', !mounted);
      el.innerHTML = `<span class="tf-mount-ico" aria-hidden="true">${mounted ? '↓' : '🐴'}</span><b>${esc(label)}</b>`;
    },
  };
}
