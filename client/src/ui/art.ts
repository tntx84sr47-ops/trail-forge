import { cssImage } from '../assets/manifest';
import { bootProgress } from '../assets/loader';
/** Set-7 painted art: URLs relative to the app base, plus the boot screen / menu backgrounds. */
export const assetUrl = (path: string): string => `${import.meta.env.BASE_URL ?? './'}assets/${path}`;

const BOOT_MIN_MS = 1500;

/** P1: the #boot bar shows real progress — the start scene's textures and models (assets/loader.ts bootProgress). */
function bootBar(): void {
  const el = document.getElementById('boot');
  const bar = el?.querySelector<HTMLElement>('.boot-bar');
  if (!el || !bar || el.classList.contains('done')) return;
  bar.classList.add('det');
  bar.style.setProperty('--p', (0.12 + 0.88 * bootProgress()).toFixed(3));
  window.setTimeout(bootBar, 120);
}
if (typeof document !== 'undefined') bootBar();

/**
 * Fade the loading picture out once the first frame is ready, but never show it for less than 1.5 s.
 * (Holding it until the start scene's textures are in was tried in P1 stage 2: +0.5 s to playable on the
 * measure-load emulation, so the world shows at once and the textures sharpen in place — docs/LOAD.md.)
 */
export function dismissBoot(): void {
  const el = document.getElementById('boot');
  if (!el || el.classList.contains('done')) return;
  if ((window as unknown as { __tfHoldBoot?: boolean }).__tfHoldBoot) {
    window.setTimeout(dismissBoot, 200);
    return;
  }
  const wait = BOOT_MIN_MS - performance.now();
  if (wait > 0) {
    window.setTimeout(dismissBoot, wait);
    return;
  }
  el.classList.add('done');
  window.setTimeout(() => el.remove(), 700);
}

/** CSS image for an asset: image-set(AVIF, WebP, original) from the P1 pipeline, plain url() in dev. */
const abs = (path: string): string => cssImage(assetUrl(path));

/** ui2 pictures used by the CSS skin (style.css reads them as --u2-<name>). */
const UI2 = [
  'slot_empty',
  'slot_selected',
  'slot_locked',
  'action_button_round',
  'action_button_round_pressed',
  'action_button_small',
  'action_button_small_pressed',
  'joystick_base',
  'joystick_knob',
  'toggle_on',
  'toggle_off',
  'tab_active',
  'tab_inactive',
  'modal_frame',
  'toast_frame',
  'tooltip_frame',
  'bar_frame_hp',
  'bar_frame_xp',
  'bar_frame_thirst',
  'bar_frame_hunger',
  'bar_fill_hp',
  'bar_fill_stamina',
  'bar_fill_thirst',
  'bar_fill_hunger',
  'bar_fill_xp',
  'close_button',
  'close_button_pressed',
  'badge_round',
  'slider_track',
  'slider_knob',
] as const;

export function applyScreenArt(): void {
  const root = document.documentElement.style;
  root.setProperty('--art-title', abs('screens/title_background.jpg'));
  root.setProperty('--art-menu', abs('screens/menu_background.jpg'));
  for (const name of UI2) root.setProperty(`--u2-${name.replace(/_/g, '-')}`, abs(`ui2/${name}.png`));
  root.setProperty('--ui-minimap-frame', abs('ui/minimap_frame.png'));
  root.setProperty('--ui-button-green', abs('ui/button_green.png'));
  document.documentElement.classList.add('ui2');
}
