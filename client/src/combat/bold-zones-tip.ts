/**
 * S-be00b74 — after the first-fight hint, the first time a danger circle (attack telegraph) shows while the bold overlay
 * is off, the banner says once per device where to make danger zones bolder: «Плохо видно круги опасности? «Семья и PIN»
 * → «контраст» — покажет их ярче» / "Hard to see the danger circles? Family & PIN → contrast shows them bolder".
 * The overlay is CQ4-6 (tele-aid.ts, drawn when contrast or colorblind is on). The switch names come from the caller's
 * i18n `t`, so the line follows a renamed label. Every mode (Family telegraphs are amber circles too). Cleared by the
 * parent hint reset (S-bec0ae1). Pure except localStorage: boss-render passes `say` and whether the banner is busy.
 */
import type { GameState } from '../../../shared/types.ts';
import { teleAidOn } from './tele-aid-rules';
import { hintEpoch } from './hint-reset';
import { anyFirstHint } from './first-hint-key'; // S-1f4a94a

export const BOLD_KEY = 'tf.b1.boldZones';
export const boldZonesStats = { shown: 0, last: '' };

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const deviceStore = (): Store | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

export function boldZonesLine(ru: boolean, t: (k: string) => string): string {
  const name = (k: string, fb: string) => {
    const v = t(k);
    return v !== k ? v : fb;
  };
  const panel = name('menu.parental', ru ? 'Семья и PIN' : 'Family & PIN');
  const sw = name('parental.a11y_contrast', ru ? 'контраст' : 'contrast');
  return ru ? `Плохо видно круги опасности? «${panel}» → «${sw}» — покажет их ярче` : `Hard to see the danger circles? ${panel} → ${sw} shows them bolder`;
}

export class BoldZonesTip {
  private told: boolean;
  private epoch = hintEpoch.n;
  private seen = -1;
  private readonly store: Store | null;

  constructor(store: Store | null = deviceStore()) {
    this.store = store;
    let told = false;
    try {
      told = this.store?.getItem(BOLD_KEY) === '1';
    } catch {
      /* unreadable: once per session */
    }
    this.told = told;
  }

  /**
   * Every frame. `telegraphs`: the running count of attack telegraphs drawn (feelStats.telegraphs); a rise means a
   * danger circle just appeared. Says the line at most once, after the first-fight hint was given on this device.
   */
  tick(state: GameState, telegraphs: number, ru: boolean, t: (k: string) => string, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    if (this.epoch !== hintEpoch.n) { this.epoch = hintEpoch.n; this.told = false; } // S-bec0ae1 parent reset
    const rose = this.seen >= 0 && telegraphs > this.seen;
    if (this.seen < 0 || rose) this.seen = telegraphs;
    if (this.told || !rose || blocked || state.panel || teleAidOn(state.a11y)) return null;
    let hinted = false;
    try {
      hinted = anyFirstHint(this.store); // S-1f4a94a: the gentle or the Hardcore first-fight card
    } catch {
      /* unreadable */
    }
    if (!hinted) return null; // the first-fight hint (weapon-chip) comes first
    this.told = true;
    const line = boldZonesLine(ru, t);
    boldZonesStats.shown++;
    boldZonesStats.last = line;
    say(line, 6);
    try {
      this.store?.setItem(BOLD_KEY, '1');
    } catch {
      /* ignore */
    }
    return line;
  }
}
