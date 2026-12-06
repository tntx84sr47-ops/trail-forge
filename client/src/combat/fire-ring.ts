/**
 * LEAD P0-4 — the cooldown ring on the Fire orb (DOM only; the rules are shared/combat/ranged.ts).
 * Reloading: an amber arc fills around the orb and the orb dims; drawing a sling / bow (Aim held): a light arc fills;
 * ready: no ring. Lives inside the HUD's `[data-btn="fire"]` button (re-attached if the HUD rewrites the button text).
 */
import type { GameState } from '../../../shared/types.ts';
import { rangedGate } from '../../../shared/combat/ranged.ts';

/** For tests / e2e (`__tfB1.fire`). */
export const fireRingStats = { reload: 1, draw: 1, frames: 0 };

export class FireRing {
  private el: HTMLSpanElement | null = null;
  private last = '';

  update(state: GameState): void {
    if (typeof document === 'undefined') return;
    const btn = document.querySelector('[data-btn="fire"]') as HTMLElement | null;
    if (!btn) return;
    const tool = state.hotbar[state.hotbarIndex];
    const g = rangedGate(state, tool);
    const drawing = state.player.aiming && g.draw < 1;
    fireRingStats.reload = g.reload;
    fireRingStats.draw = g.draw;
    const busy = g.reload < 1 || drawing;
    if (busy) fireRingStats.frames++;
    if (!this.el || this.el.parentElement !== btn) {
      this.el = document.createElement('span');
      this.el.className = 'tf-fire-ring';
      this.el.setAttribute('aria-hidden', 'true');
      Object.assign(this.el.style, {
        position: 'absolute', inset: '-5px', borderRadius: '50%', pointerEvents: 'none',
        WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px))',
        mask: 'radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px))',
      });
      if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
      btn.appendChild(this.el);
      this.last = '';
    }
    const f = g.reload < 1 ? g.reload : g.draw;
    const color = g.reload < 1 ? '#ffb347' : '#bfe6ff';
    const key = busy ? `${color}:${Math.round(f * 50)}` : 'off';
    if (key === this.last) return;
    this.last = key;
    this.el.style.display = busy ? 'block' : 'none';
    this.el.style.background = `conic-gradient(${color} ${(f * 360).toFixed(1)}deg, rgba(255,255,255,.18) 0deg)`;
    btn.style.opacity = g.reload < 1 ? '0.6' : '';
  }

  dispose(): void {
    this.el?.remove();
    this.el = null;
  }
}
