/**
 * S-2ea8414 — how many shots are left, on the hotbar cell itself: a small count in the top-left corner of the bow
 * (arrows of this world: blunt in Family / Classic, broadheads in Hardcore), the crossbow (bolts) and the sling (stones).
 * Nothing where the ammo is free or unlimited (Family stones / arrows, an item ITEMS has not shipped yet); red at 0 so
 * the child sees why Fire does nothing. Decorates the hotbar that hud.ts draws (no hud.ts change): the badge is put back
 * whenever the hotbar is redrawn. Pure count + a tiny DOM pass.
 */
import type { GameState } from '../../../shared/types.ts';
import { arrowsOf } from '../../../shared/combat/bow-draw.ts';
import { boltsOf, offeredHere } from '../../../shared/combat/crossbow.ts';
import { stonesOf } from '../../../shared/combat/sling-spin.ts';

export const quiverStats = { badges: 0, last: '' };

/** Shots left for a hotbar item, or null when there is nothing to count (not a ranged tool, free or unlimited ammo). */
export function quiverCount(state: GameState, id: string | null | undefined): number | null {
  let n: number;
  if (id === 'bow') n = arrowsOf(state);
  else if (id === 'crossbow') {
    if (!offeredHere(state, id)) return null;
    n = boltsOf(state);
  } else if (id === 'sling') {
    if (state.familyMode) return null; // stones are free in Family
    n = stonesOf(state);
  } else return null;
  return Number.isFinite(n) ? n : null;
}

/** «99+» above 99, so the badge never grows past the corner. */
export const quiverText = (n: number): string => (n > 99 ? '99+' : String(n));

export class QuiverBadge {
  private sig = '';

  update(state: GameState): void {
    if (typeof document === 'undefined') return;
    const bar = document.getElementById('hotbar');
    if (!bar) return;
    const counts = state.hotbar.map((id) => quiverCount(state, id));
    const want = counts.filter((n) => n !== null).length;
    const sig = counts.join(',');
    // hud.ts redraws the cells (innerHTML) on a hotbar change: put the badges back when they are gone
    if (sig === this.sig && bar.querySelectorAll('.tf-quiver').length === want) return;
    this.sig = sig;
    bar.querySelectorAll('.tf-quiver').forEach((e) => e.remove());
    counts.forEach((n, i) => {
      if (n === null) return;
      const cell = bar.querySelector(`.hb[data-h="${i}"]`) as HTMLElement | null;
      if (!cell) return;
      const b = document.createElement('b');
      b.className = 'tf-quiver';
      b.textContent = quiverText(n);
      b.setAttribute('aria-label', `${n}`);
      Object.assign(b.style, {
        position: 'absolute', left: '3px', top: '2px', fontSize: '10px', fontWeight: '700', lineHeight: '12px',
        padding: '0 3px', borderRadius: '6px', pointerEvents: 'none',
        background: n === 0 ? 'rgba(200,50,40,.9)' : 'rgba(0,0,0,.55)', color: '#fff',
      });
      if (getComputedStyle(cell).position === 'static') cell.style.position = 'relative';
      cell.appendChild(b);
    });
    quiverStats.badges = bar.querySelectorAll('.tf-quiver').length;
    quiverStats.last = sig;
  }
}
