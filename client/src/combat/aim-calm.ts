/**
 * S-833d825 — the soft amber reticle over a creature that is already calming (Family / Classic). The rule is shared
 * (shared/combat/aim-target.ts aimCalming); this module only owns its look, so the HUD needs one hook line.
 * Amber = the Family telegraph colour (client/src/mobs/telegraphs.ts, rgb .98/.73/.34), softer than the red #ff5a4a.
 */
import { aimCalming } from '../../../shared/combat/aim-target.ts';
import type { GameState } from '../../../shared/types.ts';
import { hintEpoch } from './hint-reset';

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

/** S-3eb4dd5: the first time the amber shows on this device, say what it means (RU / EN, once, like the first-fight hint). */
export const AMBER_HINT: [string, string] = ['Прицел стал жёлтым — существо успокаивается, продолжай!', 'The ring turned amber: it is calming down — keep going!'];
const AMBER_KEY = 'tf.b1.amberHint';
export const amberHintStats = { shown: 0 };

export class AmberHint {
  private told: boolean;
  private epoch = hintEpoch.n;

  constructor() {
    let seen = false;
    try {
      seen = typeof localStorage !== 'undefined' && localStorage.getItem(AMBER_KEY) === '1';
    } catch {
      /* private mode: once per session */
    }
    this.told = seen;
  }

  /** Every frame (boss-render): returns the line when it was said. */
  update(state: GameState, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    if (this.epoch !== hintEpoch.n) { this.epoch = hintEpoch.n; this.told = false; } // S-bec0ae1 parent reset
    if (this.told || blocked || state.panel || !aimCalming(state)) return null;
    this.told = true;
    amberHintStats.shown++;
    const line = ru ? AMBER_HINT[0] : AMBER_HINT[1];
    say(line, 4);
    try {
      localStorage.setItem(AMBER_KEY, '1');
    } catch {
      /* ignore */
    }
    return line;
  }
}
