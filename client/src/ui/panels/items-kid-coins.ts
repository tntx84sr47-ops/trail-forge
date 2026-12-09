/**
 * ITEMS LR-1 stage 3 (board S-3d2022c, S-43c97d3) — child mode: the «coins · Score» row under the vitals is hidden (it cost 27 px of the
 * left column on a landscape phone) and the coins show where a child looks for what she owns: a chip in the bag title.
 * Family / Classic adults keep the row. Read-only; CSS is injected once. Hosted by hud.ts through 2 marked lines.
 */
import type { GameState } from '@shared/types.ts';

export const KID_COINS_CSS = `
.child-mode #tf-coins { display: none !important; }
.tf-kid-coins { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: 10px; background: rgba(0,0,0,.32); font-size: 14px; font-weight: 700; vertical-align: middle; }
`;
let cssDone = false;
export function ensureKidCoinsCss(): void {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const s = document.createElement('style');
  s.id = 'tf-kid-coins-css';
  s.textContent = KID_COINS_CSS;
  document.head.appendChild(s);
}

/** « 🪙 150» chip for the bag title; empty outside child mode (the HUD row already shows it). */
export function kidCoinsHtml(st: GameState): string {
  if (!st.childMode) return '';
  ensureKidCoinsCss();
  return `<span class="tf-kid-coins" data-kid-coins="1">🪙 ${Math.floor(st.coins ?? 0)}</span>`;
}
