/**
 * B1 stage 2b — the Hardcore melee button ("Удар" / "Strike"). Shown only in a Hardcore world when a mob or boss is
 * within 4 m; a tap sends the `strike` command (the server decides the hit). Family and Classic never show it.
 * Labels: RU / EN only.
 */
import type { GameState } from '../../../shared/types.ts';
import { getLocale } from '../i18n';
import { gentle } from '../../../shared/combat/rules.ts';

const NONE = [] as const;

export const STRIKE_SHOW_R = 4;
const LABEL = { ru: 'Удар', en: 'Strike' } as const;

export class StrikeButton {
  readonly el: HTMLButtonElement;
  private send: ((cmd: { type: 'strike' }) => void) | null = null;
  private pulse = 0;

  constructor(doc: Document = document) {
    const b = doc.createElement('button');
    b.id = 'b1Strike';
    b.type = 'button';
    b.hidden = true;
    b.setAttribute('aria-label', LABEL.en);
    Object.assign(b.style, {
      position: 'fixed',
      right: 'calc(22px + env(safe-area-inset-right))',
      bottom: '150px',
      width: '58px',
      height: '58px',
      borderRadius: '50%',
      border: '2px solid #e8c37a',
      background: 'radial-gradient(circle at 40% 35%, #8a5a34, #3b2414)',
      color: '#fff4dc',
      font: '600 13px system-ui, sans-serif',
      zIndex: '120',
      pointerEvents: 'auto',
      touchAction: 'manipulation',
      boxShadow: '0 2px 6px rgba(0,0,0,.45)',
    } as CSSStyleDeclaration);
    const fire = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      this.send?.({ type: 'strike' });
      this.pulse = 0.18;
    };
    b.addEventListener('touchstart', fire, { passive: false });
    b.addEventListener('mousedown', fire);
    doc.body.appendChild(b);
    this.el = b;
  }

  bind(send: (cmd: { type: 'strike' }) => void): void {
    this.send = send;
  }

  /** Every frame: visible only in Hardcore with something to hit close by. */
  update(state: GameState, dt: number): void {
    const p = state.player?.position;
    let show = false;
    if (!gentle(state) && p) {
      // Audit B: plain loops (no per-frame closures).
      const c = state.combat;
      for (const m of c?.mobs ?? NONE) if (m.mode !== 'calmed' && m.mode !== 'dissolve' && Math.hypot(m.x - p.x, m.z - p.z) <= STRIKE_SHOW_R) { show = true; break; }
      if (!show) for (const b of c?.bosses ?? NONE) if (b.mode !== 'calmed' && b.mode !== 'defeated' && Math.hypot(b.x - p.x, b.z - p.z) <= STRIKE_SHOW_R + 2) { show = true; break; }
    }
    if (this.el.hidden === show) this.el.hidden = !show;
    const label = LABEL[getLocale()] ?? LABEL.en;
    if (this.el.textContent !== label) {
      this.el.textContent = label;
      this.el.setAttribute('aria-label', label);
    }
    this.pulse = Math.max(0, this.pulse - dt);
    this.el.style.transform = this.pulse > 0 ? 'scale(0.9)' : '';
  }

  dispose(): void {
    this.el.remove();
  }
}
