/**
 * PC input — small key-cap badges on the action buttons ("E", "Space", "RMB", gamepad "A") that show only while the
 * player uses a keyboard or a gamepad (CSS on <html data-input>), plus a one-time "click to take the mouse" card.
 * Reads the current bindings, so a rebind updates the badges at once.
 */
import { t } from '../i18n';
import { PAD_BUTTONS, codeLabel, loadBindings, type ActionId } from './bindings.ts';

const BTN_ACTION: Record<string, ActionId> = {
  action: 'interact',
  jump: 'jump',
  crouch: 'crouch',
  aim: 'aim',
  fire: 'primary',
  party: 'carry',
};
const PAD_NAMES: Record<number, string> = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 10: 'L3', 11: 'R3' };

export function installKeyBadges(root: HTMLElement): void {
  const refresh = () => {
    const b = loadBindings();
    root.querySelectorAll<HTMLElement>('[data-btn]').forEach((el) => {
      const a = BTN_ACTION[el.dataset.btn ?? ''];
      if (!a) return;
      let badge = el.querySelector<HTMLElement>(':scope > .kbd-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'kbd-badge';
        badge.setAttribute('aria-hidden', 'true');
        el.appendChild(badge);
      }
      const key = codeLabel(b.keys[a][0] ?? b.keys[a][1]);
      const pad = PAD_BUTTONS[a] !== undefined ? PAD_NAMES[PAD_BUTTONS[a]!] : undefined;
      badge.dataset.key = key;
      badge.dataset.pad = pad ?? '';
      badge.textContent = document.documentElement.dataset.input === 'pad' && pad ? pad : key;
    });
  };
  refresh();
  window.addEventListener('tf-bindings-changed', refresh);
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-input'] });

  // one-time card the first time the keyboard is used on a device with a mouse
  let shown = false;
  try {
    shown = localStorage.getItem('tf-pc-hint') === '1';
  } catch {
    /* ignore */
  }
  if (shown) return;
  const obs = new MutationObserver(() => {
    if (document.documentElement.dataset.input !== 'kbm') return;
    obs.disconnect();
    try {
      localStorage.setItem('tf-pc-hint', '1');
    } catch {
      /* ignore */
    }
    const card = document.createElement('div');
    card.className = 'pc-hint-card';
    card.setAttribute('role', 'status');
    card.textContent = t('keys.capture_hint');
    root.appendChild(card);
    window.setTimeout(() => card.remove(), 7000);
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-input'] });
}
