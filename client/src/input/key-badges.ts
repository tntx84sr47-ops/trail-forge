/**
 * PC input — small key-cap badges on the action buttons ("E", "Space", "RMB", gamepad "A") that show only while the
 * player uses a keyboard or a gamepad (CSS on <html data-input>), plus a one-time "click to take the mouse" card.
 * Reads the current bindings, so a rebind updates the badges at once.
 */
import { t } from '../i18n';
import { codeLabel, loadBindings, loadPad, type ActionId } from './bindings.ts';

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
  try {
    // a finger as the primary pointer = phone / tablet: keep the touch geometry; anything else is a desktop
    // ?desk=1 / ?desk=0 (or localStorage tf-desk) forces it, e.g. for headless screenshots where the pointer reads as coarse
    const force = new URLSearchParams(location.search).get('desk') ?? localStorage.getItem('tf-desk');
    const desk = force === '1' || (force !== '0' && !window.matchMedia('(pointer: coarse)').matches);
    if (desk) document.documentElement.dataset.desk = '1';
  } catch {
    /* no matchMedia */
  }
  const refresh = () => {
    const b = loadBindings();
    const padT = loadPad();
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
      const pad = padT[a] !== undefined ? PAD_NAMES[padT[a]!] : undefined;
      badge.dataset.key = key;
      badge.dataset.pad = pad ?? '';
      badge.textContent = document.documentElement.dataset.input === 'pad' && pad ? pad : key;
    });
  };
  refresh();
  // footer strip under an open window while a gamepad is the active device
  const strip = document.createElement('div');
  strip.id = 'padHint';
  strip.setAttribute('aria-hidden', 'true');
  strip.textContent = t('keys.padhint');
  root.appendChild(strip);
  const panelEl = root.querySelector<HTMLElement>('#panel');
  const syncStrip = () => strip.classList.toggle('on', !!panelEl && !panelEl.hidden);
  if (panelEl) new MutationObserver(syncStrip).observe(panelEl, { attributes: true, attributeFilter: ['hidden'] });
  syncStrip();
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

// ---- PC tutorial: the first steps talk about the stick and swiping, which a keyboard player never uses ----

/** True while the player drives with a keyboard or a pad. */
export function pcMode(): boolean {
  return document.documentElement.dataset.input === 'kbm' || document.documentElement.dataset.input === 'pad';
}

/** Tutorial text for step 0..3 in PC mode, with the player's real keys filled in; null on touch. */
export function pcTutorialText(step: number): string | null {
  if (!pcMode()) return null;
  const b = loadBindings();
  const k = (a: ActionId) => codeLabel(b.keys[a][0] ?? b.keys[a][1]);
  const key = `tutorial.k${Math.min(3, Math.max(0, step)) + 1}`;
  return t(key)
    .replace('{move}', [k('forward'), k('left'), k('back'), k('right')].join(' '))
    .replace('{use}', k('interact'))
    .replace('{bag}', k('inventory'));
}

let lastYaw: number | null = null;
let lookAcc = 0;
/** Call once per HUD update with the player's speed and yaw; says whether the PC player has walked and looked. */
export function pcTutorialProgress(speed: number, yaw: number): { moved: boolean; looked: boolean } {
  if (lastYaw !== null && pcMode()) lookAcc += Math.abs(Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw)));
  lastYaw = yaw;
  return { moved: pcMode() && speed > 1, looked: pcMode() && lookAcc > 0.5 };
}

/** A new tutorial step starts counting the player's looking from zero. */
export function pcTutorialReset(): void {
  lookAcc = 0;
}

/** Run `cb` whenever the input mode changes (to re-render texts). */
export function onInputModeChange(cb: () => void): void {
  new MutationObserver(cb).observe(document.documentElement, { attributes: true, attributeFilter: ['data-input'] });
}
