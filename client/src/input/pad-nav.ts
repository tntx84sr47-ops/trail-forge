/**
 * PC input — gamepad menu navigation. With a pad in hand a window (bag, craft, settings...) has no cursor: the D-pad or
 * left stick moves a focus ring between the window's buttons, A presses, B closes, left/right on a slider changes it.
 * pickNext is pure (unit tested); PadNav is the thin DOM part.
 */
export interface NavRect {
  l: number;
  t: number;
  r: number;
  b: number;
}
export type Dir = 'up' | 'down' | 'left' | 'right';

/** Best neighbour of `cur` in direction `dir` (nearest along the axis, penalising sideways offset). -1 → none. */
export function pickNext(rects: readonly NavRect[], cur: number, dir: Dir): number {
  if (!rects.length) return -1;
  if (cur < 0 || cur >= rects.length) {
    // nothing focused yet: the top-left-most element
    let best = 0;
    for (let i = 1; i < rects.length; i++) {
      const a = rects[i]!;
      const b = rects[best]!;
      if (a.t < b.t - 4 || (Math.abs(a.t - b.t) <= 4 && a.l < b.l)) best = i;
    }
    return best;
  }
  const c = rects[cur]!;
  const cx = (c.l + c.r) / 2;
  const cy = (c.t + c.b) / 2;
  let best = -1;
  let bestScore = Infinity;
  for (let i = 0; i < rects.length; i++) {
    if (i === cur) continue;
    const r = rects[i]!;
    const dx = (r.l + r.r) / 2 - cx;
    const dy = (r.t + r.b) / 2 - cy;
    const along = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy;
    // sideways offset = gap between the two boxes on the other axis (0 when they overlap), so wide rows such as
    // sliders are reachable from a narrow button above or below them
    const across =
      dir === 'left' || dir === 'right' ? Math.max(0, r.t - c.b, c.t - r.b) : Math.max(0, r.l - c.r, c.l - r.r);
    if (along <= 1) continue; // behind or level
    if (across > along * 2.5 + 40) continue; // too far off the line
    const score = along + across;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

const FOCUSABLE = 'button, [data-act], [data-btn], [role="button"], input, select, a[href]';
const CLOSERS = '[data-x], .pn-x, .cm-close, .dlg-x, [data-hdone]';

export class PadNav {
  private idx = -1;
  private el: HTMLElement | null = null;

  private root(): HTMLElement | null {
    return document.getElementById('panel');
  }

  private items(): HTMLElement[] {
    const root = this.root();
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((e) => {
      if ((e as HTMLButtonElement).disabled) return false;
      const r = e.getBoundingClientRect();
      return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden';
    });
  }

  private mark(el: HTMLElement | null): void {
    this.el?.classList.remove('pad-focus');
    this.el = el;
    if (el) {
      el.classList.add('pad-focus');
      try {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } catch {
        /* old browser */
      }
    }
  }

  /** Call when the window changes or closes. */
  reset(): void {
    this.idx = -1;
    this.mark(null);
  }

  move(dir: Dir): void {
    const items = this.items();
    if (!items.length) return;
    // keep the focus on the same element if the window re-rendered around it
    let cur = this.el ? items.indexOf(this.el) : -1;
    if (cur < 0) cur = this.idx >= 0 && this.idx < items.length && !this.el ? this.idx : -1;
    const focused = cur >= 0 ? items[cur]! : null;
    if (focused && focused instanceof HTMLInputElement && focused.type === 'range' && (dir === 'left' || dir === 'right')) {
      const step = Number(focused.step) || Math.max(1, (Number(focused.max) - Number(focused.min)) / 20);
      focused.value = String(Math.min(Number(focused.max), Math.max(Number(focused.min), Number(focused.value) + (dir === 'right' ? step : -step))));
      focused.dispatchEvent(new Event('input', { bubbles: true }));
      focused.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const next = pickNext(
      items.map((e) => {
        const r = e.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom };
      }),
      cur,
      dir,
    );
    if (next < 0) return;
    this.idx = next;
    this.mark(items[next]!);
  }

  /** A: press the focused element (or the first one when nothing is focused yet). */
  activate(): void {
    const items = this.items();
    let el = this.el && items.includes(this.el) ? this.el : null;
    if (!el) {
      this.move('down');
      el = this.el;
    }
    if (!el) return;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.click();
    else el.click();
  }

  /** B: close the window through its own ✕ when it has one. Returns false if there is none (caller closes the panel). */
  close(): boolean {
    const x = this.root()?.querySelector<HTMLElement>(CLOSERS);
    if (!x) return false;
    x.click();
    return true;
  }
}

/** Set while the keys screen waits for a gamepad button: DesktopInput then leaves the pad alone. */
export const padCapture = { on: false };
