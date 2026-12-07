import { updateScrollFade } from './scroll-fade.ts';
/** LEAD (owner 2026-12-07 "windows look stupid"): a window must never sit on top of the HUD chrome.
 *  After a window is shown, measure it against the leaves of the top bar (stat bars, coin / score chip) and the top buttons.
 *  If it covers any of them, the root gets `hud-under` and CSS hides that chrome while the window is open
 *  (the window has its own ✕, so nothing is lost). Narrow side windows (craft, hero editor) leave the chrome alone. */
export function clearHudUnderWindow(root: HTMLElement, win: HTMLElement): void {
  let under = false;
  if (root.classList.contains('panel-open') && !win.hidden) {
    const a = win.getBoundingClientRect();
    if (a.width > 0 && a.height > 0) {
      const leaves = root.querySelectorAll<HTMLElement>('.topbar *, .top-actions *');
      for (let i = 0; i < leaves.length; i++) {
        const el = leaves[i]!;
        if (el.childElementCount > 0 || el.hidden) continue;
        const b = el.getBoundingClientRect();
        if (b.width < 2 || b.height < 2) continue;
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) { under = true; break; }
      }
    }
  }
  root.classList.toggle('hud-under', under);
}

let watch = 0;
/** A window animates in, re-flows, and the stat bars can appear after it opened, so keep looking (cheap, 4x a second) while it is open. */
export function scheduleClearHud(root: HTMLElement, win: HTMLElement): void {
  requestAnimationFrame(() => clearHudUnderWindow(root, win));
  if (watch || !root.classList.contains('panel-open')) return;
  watch = window.setInterval(() => {
    clearHudUnderWindow(root, win);
    updateScrollFade(win); // windows re-render; keep the sideways-strip fades right
    if (!root.classList.contains('panel-open')) { window.clearInterval(watch); watch = 0; }
  }, 250);
}
