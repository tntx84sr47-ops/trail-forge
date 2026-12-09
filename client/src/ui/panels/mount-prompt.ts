/**
 * G139/G147: on-screen Mount / Dismount / Call when a tamed horse is ready.
 * G147: show Ride only within ~6 m (not 160 m); Call when 6–160 m; one tap must not
 * remount after Dismount (pointerdown + click both fired and immediately mounted again).
 */
import type { Game } from '@shared/types.ts';
import { mountMode } from '@shared/mount-mode.ts'; // ==== LEAD ==== one rule, see shared/mount-mode.ts
import { getLocale, t } from '../../i18n';
import { esc } from './text.ts';

/** How close you must be to Ride. Dismount always shows while mounted. */

type Mode = 'hide' | 'ride' | 'call';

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
  let armed = false;
  let lockUntil = 0;

  const doAction = () => {
    const now = performance.now();
    if (now < lockUntil) return;
    lockUntil = now + 280;
    const g = getGame();
    if (g.state.player.mounted) {
      g.command({ type: 'dismount' });
      return;
    }
    // ==== LEAD ==== the same rule that decides what the button shows decides what a tap does
    if (mountMode(g.state) === 'call') g.command({ type: 'callHorse' });
    else g.command({ type: 'mount' });
  };

  // G147: arm on pointerdown, fire once on pointerup — never also on click (that remounted).
  el.addEventListener(
    'pointerdown',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      armed = true;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    { passive: false },
  );
  el.addEventListener(
    'pointerup',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!armed) return;
      armed = false;
      doAction();
    },
    { passive: false },
  );
  el.addEventListener('pointercancel', () => {
    armed = false;
  });
  el.addEventListener(
    'click',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    { passive: false },
  );

  return {
    update(g) {
      if (g.state.panel || g.state.dialog) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const next: Mode = mountMode(g.state); // ==== LEAD ==== was: hidden whenever a tamed horse existed, so no way to call it
      if (next === 'hide') {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const label = next === 'call' ? t('btn.call_horse') : t('btn.mount');
      const cache = `${getLocale()}:${next}`;
      if (cache === sig && !el.hidden) return;
      sig = cache;
      el.hidden = false;
      el.setAttribute('aria-label', label);
      el.classList.remove('mounted');
      el.classList.add('pulse');
      el.classList.toggle('call', next === 'call');
      const ico = next === 'call' ? '📣' : '🐴';
      el.innerHTML = `<span class="tf-mount-ico" aria-hidden="true">${ico}</span><b>${esc(label)}</b>`;
    },
  };
}
