/**
 * A toddler's first time on the horse: the world waits until they tap Dismount.
 * Off in automation unless ?todbeat=1, and off entirely with ?todbeat=0.
 */
import type { Game } from '@shared/types.ts';
import { t } from '../i18n';
import { toddlerBeatOn } from './play-flags.ts';

export const TODDLER_OFF_KEY = 'tf.ride.toddlerOff';

let hold = false;

export function toddlerHold(): boolean {
  return hold;
}

function seen(): boolean {
  try {
    return localStorage.getItem(TODDLER_OFF_KEY) === '1';
  } catch {
    return true;
  }
}

function mark(): void {
  try {
    localStorage.setItem(TODDLER_OFF_KEY, '1');
  } catch {
    /* the beat can show again */
  }
}

export function isToddler(): boolean {
  if (!toddlerBeatOn()) return false;
  try {
    if (new URLSearchParams(location.search).get('todbeat') === '1') return true;
    return document.documentElement.dataset.kind === 'toddler';
  } catch {
    return false;
  }
}

export function mountToddlerBeat(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const card = document.createElement('div');
  card.id = 'tf-toddler-off';
  card.className = 'tf-toddler-off';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.innerHTML = `<div class="tf-toddler-card"><p data-tod="line"></p><button type="button" id="tf-toddler-off-btn"></button></div>`;
  root.append(card);
  const line = card.querySelector('[data-tod="line"]') as HTMLElement;
  const btn = card.querySelector('#tf-toddler-off-btn') as HTMLButtonElement;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    mark();
    hold = false;
    card.hidden = true;
    getGame().command({ type: 'dismount' });
  });
  return {
    update(g) {
      const on = isToddler() && !!g.state.player.mounted && !seen();
      hold = on;
      card.hidden = !on;
      if (!on) return;
      line.textContent = t('ride.toddler');
      btn.textContent = t('ride.off');
    },
  };
}
