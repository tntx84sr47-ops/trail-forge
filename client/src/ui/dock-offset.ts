/**
 * LEAD P0 S-cf11b80 (owner, iPhone 17 Pro Max 956x440): the left near-action column (Post / Board / Sawmill / Shop chips) had
 * a fixed top, sized for the vitals strip with its bars folded away (hp / stamina / thirst full). With any bar below max the
 * strip grows by ~28 px and the first chip sat on it. The vitals strip changes height at any moment (bars fold and unfold,
 * air bar, child mode), so the dock reads its real bottom edge: `--tf-dock-top` on <html>, 4 times a second, only when it
 * changed. panels.css takes max(its own top, this value). No state, nothing saved, no effect when the strip is hidden.
 */
let installed = false;
let last = -1;
let lastCoins = '';

/** Lowest edge of the left HUD stack (vitals strip, then the coins / score row under it) + 6 px; 0 when nothing shows. */
export function dockTopFor(edges: ReadonlyArray<{ bottom: number; height: number }>): number {
  let low = 0;
  for (const e of edges) if (e.height > 0 && Number.isFinite(e.bottom) && e.bottom > low) low = e.bottom;
  return low > 0 ? Math.ceil(low + 6) : 0; // nothing visible: panels.css default
}

export function installDockOffset(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const tick = (): void => {
    const top = dockTopFor(['#vitals', '#tf-coins'].map((q) => document.querySelector(q)?.getBoundingClientRect() ?? { bottom: 0, height: 0 }));
    const c = document.querySelector('#tf-coins')?.getBoundingClientRect();
    const coins = c && c.height > 0 ? `${Math.round(c.top + c.height / 2)}|${Math.ceil(c.right)}` : '';
    if (coins !== lastCoins) {
      // LEAD S-7480564: the Family chip rides to the right of the coins row on landscape phones (panels.css)
      lastCoins = coins;
      const [mid, right] = coins.split('|');
      const root = document.documentElement.style;
      if (coins) {
        root.setProperty('--tf-coins-mid', `${mid}px`);
        root.setProperty('--tf-coins-right', `${right}px`);
      } else {
        root.removeProperty('--tf-coins-mid');
        root.removeProperty('--tf-coins-right');
      }
    }
    if (top === last) return;
    last = top;
    document.documentElement.style.setProperty('--tf-dock-top', `${top}px`);
  };
  tick();
  setInterval(tick, 250);
}
