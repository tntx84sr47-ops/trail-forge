/**
 * S-833d825 — the soft amber reticle over a creature that is already calming (Family / Classic). The rule is shared
 * (shared/combat/aim-target.ts aimCalming); this module only owns its look, so the HUD needs one hook line.
 * Amber = the Family telegraph colour (client/src/mobs/telegraphs.ts, rgb .98/.73/.34), softer than the red #ff5a4a.
 */
import { aimCalming } from '../../../shared/combat/aim-target.ts';
import type { GameState } from '../../../shared/types.ts';

export const CALM_AMBER = '#f9ba57';
export const aimCalmStats = { on: false };

let styled = false;
function style(): void {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.id = 'b1AimCalm';
  s.textContent =
    `.reticle.on-target.calming{border-color:${CALM_AMBER}}` +
    `.reticle.on-target.calming::before,.reticle.on-target.calming::after{background:${CALM_AMBER}}` +
    `.center-dot.on-target.calming{background:${CALM_AMBER}}`;
  document.head.appendChild(s);
}

/** HUD hook (every frame): add / remove the `calming` class on the reticle and the centre dot. */
export function markCalming(state: GameState, ...els: (HTMLElement | null | undefined)[]): void {
  style();
  const on = aimCalming(state);
  aimCalmStats.on = on;
  for (const el of els) el?.classList.toggle('calming', on);
}
