/**
 * One screen that says how to play on a phone: move, look, the camera, Action, the horse.
 * Opened from the top bar. It does not open by itself, so a test that is doing something else is not covered.
 */
import { t } from '../../i18n';
import { coachOn } from '../play-flags.ts';

const SEEN = 'tf.controls.seen';

export interface ControlsHelpUi {
  update(): void;
}

export function mountControlsHelp(root: HTMLElement): ControlsHelpUi {
  const actions = root.querySelector('.top-actions');
  const btn = document.createElement('button');
  btn.id = 'tf-controls-btn';
  btn.type = 'button';
  btn.className = 'icon-btn';
  btn.textContent = '?';
  btn.setAttribute('aria-label', t('controls.title'));
  if (actions) actions.append(btn);

  const sheet = document.createElement('div');
  sheet.id = 'tf-controls-help';
  sheet.className = 'tf-controls-help';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.innerHTML = `<div class="tf-controls-card">
    <h2 data-controls="title"></h2>
    <ul>
      <li data-controls="move"></li>
      <li data-controls="look"></li>
      <li data-controls="camera"></li>
      <li data-controls="action"></li>
      <li data-controls="horse"></li>
    </ul>
    <button type="button" id="tf-controls-ok"></button>
  </div>`;
  root.append(sheet);
  const fill = () => {
    const title = sheet.querySelector('[data-controls="title"]') as HTMLElement;
    title.textContent = t('controls.title');
    for (const key of ['move', 'look', 'camera', 'action', 'horse'] as const) {
      const li = sheet.querySelector(`[data-controls="${key}"]`) as HTMLElement;
      li.textContent = t('controls.' + key);
    }
    (sheet.querySelector('#tf-controls-ok') as HTMLButtonElement).textContent = t('controls.ok');
    btn.setAttribute('aria-label', t('controls.title'));
  };
  const open = () => {
    fill();
    sheet.hidden = false;
  };
  const close = () => {
    sheet.hidden = true;
    try {
      localStorage.setItem(SEEN, '1');
    } catch {
      /* still closes */
    }
  };
  const maybeAfterTutorial = () => {
    if (!coachOn() || sheet.hidden === false) return;
    try {
      if (localStorage.getItem(SEEN) === '1') return;
    } catch {
      return;
    }
    open();
  };
  window.addEventListener('tf:tutorial-done', maybeAfterTutorial);
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    open();
  });
  sheet.querySelector('#tf-controls-ok')!.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    close();
  });
  return { update() {} };
}
