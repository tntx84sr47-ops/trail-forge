/** Set-7 painted art: URLs relative to the app base, plus the boot screen / menu backgrounds. */
export const assetUrl = (path: string): string => `${import.meta.env.BASE_URL ?? './'}assets/${path}`;

const BOOT_MIN_MS = 1500;

/** Fade the loading picture out once the first frame is ready, but never show it for less than 1.5 s. */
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

export function applyScreenArt(): void {
  const root = document.documentElement.style;
  root.setProperty('--art-title', `url(${assetUrl('screens/title_background.jpg')})`);
  root.setProperty('--art-menu', `url(${assetUrl('screens/menu_background.jpg')})`);
}
