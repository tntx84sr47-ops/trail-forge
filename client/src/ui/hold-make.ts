/**
 * LEAD CRAFT-2 §6.2 «mass process» — hold the Make button for about a second and it makes the most the bag allows
 * (the same amount as the «max» chip), instead of one tap = the chosen amount. A plain tap is untouched. Finger-friendly:
 * the long press never opens the browser's context menu, and the click that follows the release is swallowed.
 */
export const HOLD_MAKE_MS = 700;
const KEY = 'tf.holdmake';

/** True once this phone has used hold-Make at least once (the hint then goes away for good). */
export function holdMakeLearned(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
const learn = (): void => {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* private mode: the hint just stays */
  }
};
/** One small line under the Make button, only while there is something to gain (`max` > 1) and until the player has held it once. */
export function holdMakeHint(max: number, text: string): string {
  return max > 1 && !holdMakeLearned() ? `<small class="cs-holdhint" data-holdhint="1" style="display:block;opacity:.75;font-size:11px;margin-top:2px">${text}</small>` : '';
}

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
      learn();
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
