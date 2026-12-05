/**
 * G139/G147: on-screen Mount / Dismount / Call when a tamed horse is ready.
 * G147: show Ride only within ~6 m (not 160 m); Call when 6–160 m; one tap must not
 * remount after Dismount (pointerdown + click both fired and immediately mounted again).
 */
import type { Game } from '@shared/types.ts';
import { HORSE_CALL_MAX } from '@shared/travel.ts';
import { getLocale, t } from '../../i18n';
import { esc } from './text.ts';

/** How close you must be to Ride. Dismount always shows while mounted. */
const SHOW_R = 6;

type Mode = 'hide' | 'ride' | 'call' | 'dismount';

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
    // Prefer Call when the nearest tamed horse is beyond Ride range
    const p = g.state.player.position;
    let best: { d: number; call: boolean } | null = null;
    for (const h of g.state.horses) {
      if (!h.tamed || h.mounted) continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (!best || d < best.d) best = { d, call: d > SHOW_R && d <= HORSE_CALL_MAX };
    }
    if (best?.call) g.command({ type: 'callHorse' });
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
      // G150: ArcheAge bar owns tamed-horse controls
      if (g.state.horses.some((h) => h.tamed)) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      if (g.state.panel || g.state.dialog) {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const st = g.state;
      const p = st.player.position;
      let next: Mode = 'hide';
      if (st.player.mounted) next = 'dismount';
      else {
        let nearest = Infinity;
        for (const h of st.horses) {
          if (!h.tamed || h.mounted) continue;
          const d = Math.hypot(h.x - p.x, h.z - p.z);
          if (d < nearest) nearest = d;
        }
        if (nearest <= SHOW_R) next = 'ride';
        else if (nearest <= HORSE_CALL_MAX) next = 'call';
      }
      if (next === 'hide') {
        if (!el.hidden) el.hidden = true;
        sig = '';
        return;
      }
      const label =
        next === 'dismount' ? t('btn.dismount') : next === 'call' ? t('btn.call_horse') : t('btn.mount');
      const cache = `${getLocale()}:${next}`;
      if (cache === sig && !el.hidden) return;
      sig = cache;
      el.hidden = false;
      el.setAttribute('aria-label', label);
      el.classList.toggle('mounted', next === 'dismount');
      el.classList.toggle('pulse', next === 'ride' || next === 'call');
      el.classList.toggle('call', next === 'call');
      const ico = next === 'dismount' ? '↓' : next === 'call' ? '📣' : '🐴';
      el.innerHTML = `<span class="tf-mount-ico" aria-hidden="true">${ico}</span><b>${esc(label)}</b>`;
    },
  };
}
