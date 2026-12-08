/**
 * CQ3-4 — the hammer's poise count on the nearest boss, as a small chip centred above the chapter strip (Hardcore):
 * "Poise ●●●○○○" while hammer blows are building (a blow in the last POISE_GAP s), "Poise — steadying" during the rest
 * after a break. Hidden otherwise. Pure line builder + a tiny DOM element (no three).
 */
import type { GameState } from '../../../shared/types.ts';
import { POISE_GAP, POISE_HITS } from '../../../shared/combat/weapon-roles.ts';
import { gentle } from '../../../shared/combat/rules.ts';

export const poiseChipStats = { line: '' };
const NEAR_R = 14;

type Poise = { n: number; at: number; cd: number };

/** The chip line for this state ('' = hidden). */
export function poiseLine(state: GameState, ru: boolean): string {
  if (gentle(state)) return '';
  const now = state.simTime ?? 0;
  const p = state.player.position;
  let best: { d: number; poise: Poise } | null = null;
  for (const b of state.combat?.bosses ?? []) {
    const poise = (b as { poise?: Poise }).poise;
    if (!poise || b.mode === 'calmed' || b.mode === 'defeated') continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d <= NEAR_R && (!best || d < best.d)) best = { d, poise };
  }
  if (!best) return '';
  const word = ru ? 'Стойка' : 'Poise';
  if (now < best.poise.cd) return `${word} — ${ru ? 'приходит в себя' : 'steadying'}`;
  if (best.poise.n <= 0 || now - best.poise.at > POISE_GAP) return '';
  const n = Math.min(POISE_HITS, best.poise.n);
  return `${word} ${'●'.repeat(n)}${'○'.repeat(POISE_HITS - n)}`;
}

export class PoiseChip {
  private el: HTMLDivElement | null = null;

  update(state: GameState, ru: boolean): void {
    if (typeof document === 'undefined') return;
    const line = poiseLine(state, ru);
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.id = 'b1PoiseChip';
      Object.assign(this.el.style, {
        position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: '92px', zIndex: '60', pointerEvents: 'none',
        padding: '3px 10px', borderRadius: '12px', background: 'rgba(40,30,20,.7)', color: '#ffd38a',
        font: '600 calc(12px * var(--text-scale, 1)) system-ui, sans-serif', whiteSpace: 'nowrap', letterSpacing: '1px', // K18 text scale
      });
      this.el.hidden = true;
      document.body.appendChild(this.el);
    }
    if (line === poiseChipStats.line && this.el.hidden === !line) return;
    poiseChipStats.line = line;
    this.el.textContent = line;
    this.el.hidden = !line;
  }

  dispose(): void {
    this.el?.remove();
    this.el = null;
  }
}
