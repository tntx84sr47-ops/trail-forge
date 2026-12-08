/**
 * SQ3 (S-3fd4737) — the child's "Hand over" chip: one big button (≥ 56 px) at the bottom centre, above the quest bar,
 * clear of the top banner and the right-hand buttons at 956x440 and 844x390. Shows the grown-up's most urgent need
 * (squire-need.ts) — «Подать: Тупая стрела ×5» / "Hand over: Blunt arrow ×5" — and one tap sends `squireGive` (the
 * server decides). A need the server would refuse is grey with the reason (her last food, the tool in her hand, too
 * far) and does nothing. Hidden when there is no need: no timer, no blame. Text follows --text-scale (K18).
 */
import type { GameState } from '../../../shared/types.ts';
import { getLocale, t } from '../i18n';
import { needOf, type Need } from './squire-need';

export const squireChipStats = { shown: false, text: '', taps: 0, sent: 0, blocked: '' };
type Send = (cmd: { type: 'squireGive'; to: string; itemId: string; qty: number; uid?: string }) => void;

const itemName = (id: string): string => {
  const k = `item.${id}`;
  const v = t(k);
  return v !== k ? v : id;
};

export class SquireChip {
  readonly el: HTMLButtonElement;
  private send: Send | null = null;
  private need: Need | null = null;

  constructor(doc: Document = document) {
    const b = doc.createElement('button');
    b.id = 'b1SquireChip';
    b.type = 'button';
    b.hidden = true;
    Object.assign(b.style, {
      position: 'fixed',
      left: '50%',
      transform: 'translateX(-50%)',
      bottom: 'calc(96px + env(safe-area-inset-bottom))',
      minHeight: '56px',
      minWidth: '56px',
      maxWidth: 'min(360px, 44vw)',
      padding: '8px 18px',
      borderRadius: '28px',
      border: '2px solid #f2cf72',
      background: 'rgba(58,40,20,.86)',
      color: '#fff1cf',
      font: '600 calc(15px * var(--text-scale, 1)) system-ui, sans-serif',
      zIndex: '118',
      pointerEvents: 'auto',
      touchAction: 'manipulation',
      boxShadow: '0 2px 8px rgba(0,0,0,.45)',
    } as CSSStyleDeclaration);
    const tap = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      squireChipStats.taps++;
      const n = this.need;
      if (!n || n.blocked || !this.send) return;
      this.send({ type: 'squireGive', to: n.to, itemId: n.itemId, qty: n.qty, ...(n.uid ? { uid: n.uid } : {}) });
      squireChipStats.sent++;
    };
    b.addEventListener('touchstart', tap, { passive: false });
    b.addEventListener('mousedown', tap);
    doc.body.appendChild(b);
    this.el = b;
  }

  bind(send: Send): void {
    this.send = send;
  }

  /** Every frame. */
  update(state: GameState): void {
    const n = state.panel || state.dialog ? null : needOf(state);
    this.need = n;
    const show = !!n;
    if (this.el.hidden === show) this.el.hidden = !show;
    squireChipStats.shown = show;
    if (!n) return;
    const ru = getLocale() === 'ru';
    const what = `${itemName(n.itemId)}${n.qty > 1 ? ` ×${n.qty}` : ''}`;
    const text = n.blocked ? t(`toast.squire_${n.blocked}.kid`) : `${ru ? 'Подать' : 'Hand over'}: ${what}`;
    if (this.el.textContent !== text) this.el.textContent = text;
    this.el.style.opacity = n.blocked ? '0.6' : '1';
    this.el.setAttribute('aria-disabled', n.blocked ? 'true' : 'false');
    squireChipStats.text = text;
    squireChipStats.blocked = n.blocked ?? '';
  }
}
