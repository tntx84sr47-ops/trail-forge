/**
 * G149: one-session tip next to the fullscreen control (iPhone Safari needs Home Screen).
 */
import { t } from '../../i18n';
import { canRequestFullscreen, isFullscreen } from '../fullscreen.ts';

export interface FsTipUi {
  update(): void;
}

export function mountFsTip(root: HTMLElement): FsTipUi {
  let tip = root.querySelector('#tf-fs-tip') as HTMLButtonElement | null;
  if (!tip) {
    tip = document.createElement('button');
    tip.type = 'button';
    tip.id = 'tf-fs-tip';
    tip.className = 'tf-fs-tip';
    tip.hidden = true;
    root.appendChild(tip);
  }
  let dismissed = false;
  let shownAt = 0; // LEAD (owner: clutter): the tip leaves by itself after 8 s on screen; it stays tappable while visible
  try {
    dismissed = sessionStorage.getItem('tf.fsTip') === '1';
  } catch {
    /* ignore */
  }
  tip.addEventListener('click', () => {
    dismissed = true;
    tip!.hidden = true;
    try {
      sessionStorage.setItem('tf.fsTip', '1');
    } catch {
      /* ignore */
    }
    (root.querySelector('[data-act="fs"]') as HTMLButtonElement | null)?.click();
  });

  return {
    update() {
      if (dismissed || isFullscreen()) {
        tip!.hidden = true;
        return;
      }
      const iosHint = !canRequestFullscreen() || /iPhone|iPad|iPod/i.test(navigator.userAgent);
      const now = performance.now();
      if (!shownAt) shownAt = now;
      if (now - shownAt > 8000) { tip!.hidden = true; return; }
      tip!.hidden = false;
      tip!.textContent = iosHint ? t('toast.fullscreen_ios') : t('ui.fullscreen');
    },
  };
}
