/**
 * The first time two fingers pinch the view, one line says what that did.
 * Once per person. launchQuiet marks tf.cam.pinch seen so other tests stay quiet.
 */
import { t } from '../i18n';
import { camOn } from './play-flags.ts';

const KEY = 'tf.cam.pinch';

function seen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

function mark(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* the line can show again next visit */
  }
}

export function showPinchHint(): void {
  if (!camOn() || seen()) return;
  mark();
  let el = document.getElementById('tf-pinch-hint');
  if (!el) {
    el = document.createElement('div');
    el.id = 'tf-pinch-hint';
    el.className = 'tf-pinch-hint';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = t('cam.pinch');
  el.hidden = false;
  window.setTimeout(() => {
    const n = document.getElementById('tf-pinch-hint');
    if (n) n.hidden = true;
  }, 4200);
}
