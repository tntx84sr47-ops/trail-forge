/**
 * LEAD CRAFT-2 §6.2 «mass process» — hold the Make button for about a second and it makes the most the bag allows
 * (the same amount as the «max» chip), instead of one tap = the chosen amount. A plain tap is untouched. Finger-friendly:
 * the long press never opens the browser's context menu, and the click that follows the release is swallowed.
 */
export const HOLD_MAKE_MS = 700;

export function wireHoldMake(btn: HTMLElement | null, onHold: () => void, ms = HOLD_MAKE_MS): void {
  if (!btn) return;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let fired = false;
  const clear = (): void => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  btn.addEventListener('pointerdown', () => {
    fired = false;
    clear();
    timer = setTimeout(() => {
      timer = null;
      fired = true;
      onHold();
    }, ms);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, clear);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  // capture: runs before the normal click handler of the button, which must not run after a hold
  btn.addEventListener(
    'click',
    (e) => {
      if (!fired) return;
      fired = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true,
  );
}
