/**
 * LEAD P0-4 — the cooldown ring on the Fire orb (DOM only; the rules are shared/combat/ranged.ts).
 * Reloading: an amber arc fills around the orb and the orb dims; drawing a sling / bow (Aim held): a light arc fills;
 * ready: no ring. Lives inside the HUD's `[data-btn="fire"]` button (re-attached if the HUD rewrites the button text).
 * S-a6f7513: while the sling spins (Fire held), the ring keeps going after the short draw and shows the spin power
 * (`slingStats.p`, 0..1) in pale gold, turning warm white inside the perfect window — the same cue as the cord.
 * S-eda009a: the bow too — while it is drawn the ring fills with the full-draw fraction (`slingStats.d`), and at full
 * draw it takes the bowstring's colour: warm white while steady (best moment), red once the arm starts to shake.
 * S-8925503: the crossbow's spanning reload fills in steel and flashes warm white when the string catches (crossbow-span.ts).
 * S-1bf426b: the blowpipe / net reload keeps the amber fill and ends with the same warm-white flash.
 * S-c92eff7: the same ring on the left-thumb Fire (`fire2`), so a player firing with the left hand sees it too.
 */
import type { GameState } from '../../../shared/types.ts';
import { rangedGate } from '../../../shared/combat/ranged.ts';
import { isCrossbow } from '../../../shared/combat/crossbow.ts';
import { CrossbowSpan, READY_FLASH_TOOLS, readyFlashStats, SPAN_READY, WAIT_COLOR } from './crossbow-span';

/** For tests / e2e (`__tfB1.fire`). */
/** Ring width (px): the fill, and the ready flash (S-5e530df: 2 px thicker). */
export const RING_PX = 5;
export const RING_FLASH_PX = 7;
export const fireRingStats = { reload: 1, draw: 1, frames: 0, spin: -1, spinFrames: 0, rings: 0 };

/** S-c92eff7: the buttons that carry the ring (the right Fire and the left-thumb Fire). */
export const RING_BUTTONS = ['fire', 'fire2'] as const;

export const SPIN_COLOR = '#ffd98a';
export const SPIN_PERFECT = '#fff8ec';
export const BOW_DRAW = '#bfe6ff';
export const BOW_SHAKE = '#ff6a50';

export interface SpinIn { spinning: boolean; p: number; perfect: boolean; drawing?: boolean; d?: number; steady?: number }

/** S-a6f7513: the sling spin arc; S-eda009a: the bow draw arc. Null when neither is held. Pure. */
export function spinArc(spin: SpinIn | null | undefined): { f: number; color: string } | null {
  if (spin?.drawing && typeof spin.d === 'number') {
    const st = spin.steady ?? 1;
    const color = spin.d < 1 ? BOW_DRAW : st > 1.02 ? BOW_SHAKE : st < 0.56 ? SPIN_PERFECT : SPIN_COLOR; // as the bowstring (sling-charge.ts)
    return { f: Math.max(0.02, Math.min(1, spin.d)), color };
  }
  if (!spin?.spinning) return null;
  return { f: Math.max(0.02, Math.min(1, spin.p)), color: spin.perfect ? SPIN_PERFECT : SPIN_COLOR };
}

export class FireRing {
  private readonly els = new Map<string, HTMLSpanElement>();
  private last = '';
  /** S-8925503 (and S-29dc472 reads `span.takeReady()`). */
  readonly span = new CrossbowSpan();
  /** S-1bf426b: the blowpipe / net reload ends with the same warm-white flash. */
  readonly readyFlash = new CrossbowSpan(WAIT_COLOR, readyFlashStats);

  update(state: GameState, spin?: SpinIn): void {
    if (typeof document === 'undefined') return;
    const btns = RING_BUTTONS.map((b) => document.querySelector(`[data-btn="${b}"]`) as HTMLElement | null);
    if (!btns[0]) return;
    const tool = state.hotbar[state.hotbarIndex];
    const g = rangedGate(state, tool);
    const drawing = state.player.aiming && g.draw < 1;
    fireRingStats.reload = g.reload;
    fireRingStats.draw = g.draw;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const xb = this.span.tick(isCrossbow(tool), g.reload, now) ?? this.readyFlash.tick(!!tool && READY_FLASH_TOOLS.has(tool), g.reload, now); // S-8925503; S-1bf426b
    const arc = xb ?? (g.reload < 1 || drawing ? null : spinArc(spin)); // S-a6f7513: reload / draw first, then the spin
    fireRingStats.spin = arc && !xb ? arc.f : -1;
    if (arc && !xb) fireRingStats.spinFrames++;
    const busy = g.reload < 1 || drawing || !!arc;
    if (busy) fireRingStats.frames++;
    let fresh = false;
    RING_BUTTONS.forEach((name, i) => {
      const btn = btns[i];
      const old = this.els.get(name);
      if (!btn) { old?.remove(); this.els.delete(name); return; }
      if (old && old.parentElement === btn) return;
      const el = document.createElement('span');
      el.className = 'tf-fire-ring';
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, {
        position: 'absolute', inset: '-5px', borderRadius: '50%', pointerEvents: 'none',
        WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px))',
        mask: 'radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px))',
      });
      if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
      btn.appendChild(el);
      this.els.set(name, el);
      fresh = true;
    });
    fireRingStats.rings = this.els.size;
    const f = arc ? arc.f : g.reload < 1 ? g.reload : g.draw;
    const color = arc ? arc.color : g.reload < 1 ? '#ffb347' : '#bfe6ff';
    const key = busy ? `${color}:${Math.round(f * 50)}` : 'off';
    if (key === this.last && !fresh) return;
    this.last = key;
    // S-5e530df: the ready flash is drawn RING_FLASH_PX wide (2 px more than the fill) so it reads on a phone
    const w = color === SPAN_READY ? RING_FLASH_PX : RING_PX;
    RING_BUTTONS.forEach((name, i) => {
      const el = this.els.get(name);
      const btn = btns[i];
      if (!el || !btn) return;
      if (el.dataset.w !== String(w)) {
        el.dataset.w = String(w);
        const m = `radial-gradient(farthest-side, transparent calc(100% - ${w}px), #000 calc(100% - ${w - 1}px))`;
        el.style.setProperty('-webkit-mask', m);
        el.style.setProperty('mask', m);
      }
      el.style.display = busy ? 'block' : 'none';
      el.style.background = `conic-gradient(${color} ${(f * 360).toFixed(1)}deg, rgba(255,255,255,.18) 0deg)`;
      btn.style.opacity = g.reload < 1 ? '0.6' : '';
    });
  }

  dispose(): void {
    for (const el of this.els.values()) el.remove();
    this.els.clear();
  }
}
