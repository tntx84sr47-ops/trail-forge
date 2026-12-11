/**
 * S-bc7fcfe — a small boss ring on the HUD for the whole fight: the boss the music follows (pickMusic, so it starts and ends
 * with the fight music) shows a 34 px ring just left of the minimap (top-left under the coins when there is no minimap):
 * the left column and the coins row move with the profile and the vitals, the minimap corner does not. Family / Classic: the amber calm share
 * filling as it calms (the same calmShare as the card arc); Hardcore: its health in red, emptying. The first letter of
 * its RU / EN name sits in the middle. Readable when the boss is behind the camera, where
 * the 3D meter over its head is not. Hidden with a window open, after the fight, and for a calmed / defeated boss.
 * S-425f99b: a tap on the ring turns the camera to that boss, smoothly (TURN_SEC, the shortest way round; BossTurn).
 * S-53cbdc9: the ring pulses (PULSE_MS, 3 beats) when the boss leaves the camera view, so a child learns the tap — at most
 * once per PULSE_GAP_S, and never again for a person who has tapped it once (RING_TAPPED_KEY, per profile via hint-scope).
 * Pure model (ringModel, BossTurn, RingPulse) + a tiny DOM element.
 */
import { BOSS_TITLES, calmShare } from './boss-encounter';

export const RING_CHIP_PX = 34;
export const RING_GAP_PX = 10;
export const TURN_SEC = 0.35;
export const PULSE_GAP_S = 20;
export const PULSE_MS = 1200;
export const RING_TAPPED_KEY = 'tf.b1.ringTapped';

/** S-53cbdc9: the third-person camera looks along the hero's yaw; the boss is in view when it is within VIEW_HALF_RAD of
 *  that direction (a 956x440 landscape view is ~100° wide). Pure, no camera matrices (they can lag a teleport). */
export const VIEW_HALF_RAD = (55 * Math.PI) / 180;
export function bossInView(p: { x: number; z: number }, yaw: number, b: { x: number; z: number }): boolean {
  const dx = b.x - p.x, dz = b.z - p.z;
  if (Math.hypot(dx, dz) < 2) return true;
  let d = Math.atan2(dx, dz) - yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.abs(d) <= VIEW_HALF_RAD;
}

/** S-53cbdc9: when to pulse — the boss went out of view (or the fight starts with it out of view). Pure. */
export class RingPulse {
  private wasIn: boolean | null = null;
  private last = -Infinity;

  /** Each frame while the ring may show; true = pulse now. `shown` false resets the edge (a new fight). */
  tick(shown: boolean, inView: boolean, tapped: () => boolean, now: number): boolean {
    if (!shown) { this.wasIn = null; return false; }
    const left = !inView && this.wasIn !== false; // in → out, or out from the start
    this.wasIn = inView;
    if (!left || now - this.last < PULSE_GAP_S || tapped()) return false; // storage is read only at an out-of-view edge
    this.last = now;
    return true;
  }
}

/** Yaw facing from (x, z) toward (tx, tz) — the game's convention: forward = (sin yaw, cos yaw). */
export const yawToward = (x: number, z: number, tx: number, tz: number): number => Math.atan2(tx - x, tz - z);

/** S-425f99b: an eased camera turn the shortest way round. Pure. */
export class BossTurn {
  private from = 0;
  private delta = 0;
  private t = -1;

  start(fromYaw: number, toYaw: number): void {
    let d = (toYaw - fromYaw) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    this.from = fromYaw;
    this.delta = d;
    this.t = 0;
  }

  get active(): boolean {
    return this.t >= 0;
  }

  /** The yaw for this frame, or null when no turn runs. */
  step(dt: number): number | null {
    if (this.t < 0) return null;
    this.t = Math.min(TURN_SEC, this.t + dt);
    const k = this.t / TURN_SEC;
    const e = k * k * (3 - 2 * k); // smoothstep
    const y = this.from + this.delta * e;
    if (this.t >= TURN_SEC) this.t = -1;
    return y;
  }
}
export const CALM_COLOR = '#ffc35a';
export const HP_COLOR = '#ff5a4a';
export const bossRingStats = { shown: false, f: -1, color: '', uid: '', frames: 0, taps: 0, turns: 0, pulses: 0, inView: true };

export interface RingBoss { uid: string; id: string; bar: number; barMax: number; mode: string }

/** What the ring shows: fill 0..1, colour, the letter. Null = no ring. */
export function ringModel(b: RingBoss | null | undefined, gentleWorld: boolean, ru: boolean, panelOpen: boolean): { f: number; color: string; letter: string } | null {
  if (!b || panelOpen || b.mode === 'calmed' || b.mode === 'defeated' || b.barMax <= 0) return null;
  const t = BOSS_TITLES[b.id];
  const name = t ? t[ru ? 0 : 1] : '';
  const letter = (name.replace(/^(The |Дух |Страж |Королева )/, '')[0] ?? '•').toUpperCase();
  return gentleWorld
    ? { f: calmShare(b), color: CALM_COLOR, letter }
    : { f: Math.max(0, Math.min(1, b.bar / b.barMax)), color: HP_COLOR, letter };
}

export class BossRingChip {
  private el: HTMLDivElement | null = null;
  private last = '';
  private placed = 0;
  /** S-425f99b: called on a tap (boss-render starts the turn). */
  onTap: (() => void) | null = null;

  update(m: { f: number; color: string; letter: string } | null, uid: string): void {
    if (typeof document === 'undefined') return;
    bossRingStats.shown = !!m;
    bossRingStats.f = m ? m.f : -1;
    bossRingStats.color = m?.color ?? '';
    bossRingStats.uid = m ? uid : '';
    if (!this.el) {
      const el = document.createElement('div');
      el.id = 'tfBossRing';
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, {
        position: 'fixed', left: 'calc(12px + env(safe-area-inset-left))', top: '112px', zIndex: '60', pointerEvents: 'auto', touchAction: 'none',
        width: `${RING_CHIP_PX}px`, height: `${RING_CHIP_PX}px`, borderRadius: '50%', display: 'none', cursor: 'pointer',
        font: `700 calc(14px * var(--text-scale, 1)) system-ui, sans-serif`, color: '#fff7e0', textAlign: 'center',
        lineHeight: `${RING_CHIP_PX}px`, textShadow: '0 1px 2px rgba(0,0,0,.7)',
      });
      // S-425f99b: a tap turns the camera to the boss; the finger never reaches the look pad underneath
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        bossRingStats.taps++;
        try { localStorage.setItem(RING_TAPPED_KEY, '1'); } catch { /* private mode */ }
        this.onTap?.();
      });
      document.body.appendChild(el);
      this.el = el;
    }
    if (m && (this.el.style.display === 'none' || ++this.placed % 60 === 0)) this.place(); // once a second is enough
    const key = m ? `${m.color}:${Math.round(m.f * 60)}:${m.letter}` : 'off';
    if (key === this.last) return;
    this.last = key;
    if (!m) { this.el.style.display = 'none'; return; }
    bossRingStats.frames++;
    this.el.style.display = 'block';
    this.el.textContent = m.letter;
    // the ring: a conic fill masked to a 5 px band over a dark disc (the letter sits in the disc)
    this.el.style.background = `radial-gradient(circle, rgba(0,0,0,.55) 0 58%, transparent 59%), conic-gradient(${m.color} ${(m.f * 360).toFixed(1)}deg, rgba(255,255,255,.22) 0deg)`;
  }

  /** S-53cbdc9: has this person tapped the ring before (then no more teaching pulses)? */
  tapped(): boolean {
    try {
      return localStorage.getItem(RING_TAPPED_KEY) === '1';
    } catch {
      return false;
    }
  }

  /** S-53cbdc9: three soft beats, so the eye finds the ring. */
  pulse(): void {
    if (!this.el || this.el.style.display === 'none' || typeof this.el.animate !== 'function') return;
    bossRingStats.pulses++;
    this.el.animate([{ transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,195,90,0)' }, { transform: 'scale(1.3)', boxShadow: '0 0 0 6px rgba(255,195,90,.45)' }, { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,195,90,0)' }], { duration: PULSE_MS / 3, iterations: 3, easing: 'ease-in-out' });
  }

  /** Next to the minimap's left edge, level with its top (it moves with left-hand mode / safe areas). */
  private place(): void {
    const map = document.getElementById('minimapWrap');
    const r = map?.getBoundingClientRect();
    if (!this.el) return;
    if (r && r.width > 0) {
      this.el.style.left = `${Math.round(r.left - RING_CHIP_PX - RING_GAP_PX)}px`;
      this.el.style.top = `${Math.round(r.top + 4)}px`;
    } else {
      this.el.style.left = 'calc(12px + env(safe-area-inset-left))';
      this.el.style.top = '112px';
    }
  }

  dispose(): void {
    this.el?.remove();
    this.el = null;
  }
}
