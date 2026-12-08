/**
 * S-833d825 — the soft amber reticle over a creature that is already calming (Family / Classic). The rule is shared
 * (shared/combat/aim-target.ts aimCalming); this module only owns its look, so the HUD needs one hook line.
 * Amber = the Family telegraph colour (client/src/mobs/telegraphs.ts, rgb .98/.73/.34), softer than the red #ff5a4a.
 */
import { aimCalming, lassoTargetId } from '../../../shared/combat/aim-target.ts';
import type { GameState } from '../../../shared/types.ts';
import { hintEpoch } from './hint-reset';

export const CALM_AMBER = '#f9ba57';
export const aimCalmStats = { on: false, arc: 0, lasso: 0, dot: 0 };

let styled = false;
function style(): void {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.id = 'b1AimCalm';
  s.textContent =
    `.reticle.on-target.calming{border-color:${CALM_AMBER}}` +
    `.reticle.on-target.calming::before,.reticle.on-target.calming::after{background:${CALM_AMBER}}` +
    `.center-dot.on-target.calming{background:${CALM_AMBER}}` +
    // S-9085f3c: the calm bar as an amber arc around the ring (Family / Classic), filling clockwise as it calms
    `.b1-calm-arc{position:absolute;inset:-7px;border-radius:50%;pointer-events:none;display:none;` +
    `background:conic-gradient(${CALM_AMBER} calc(var(--calm,0) * 1turn),rgba(255,255,255,.18) 0);` +
    `-webkit-mask:radial-gradient(circle,transparent calc(50% - 3px),#000 calc(50% - 3px));mask:radial-gradient(circle,transparent calc(50% - 3px),#000 calc(50% - 3px))}` +
    `.reticle.on-target.calming .b1-calm-arc{display:block}` +
    // S-84accb6 / S-6df79c1: the lasso and the sling have no ring — their arc sits around the centre dot
    `.center-dot .b1-calm-arc{inset:-9px}.center-dot.dot-calming{background:${CALM_AMBER}}.center-dot.dot-calming .b1-calm-arc{display:block}`;
  document.head.appendChild(s);
}

/** HUD hook (every frame): add / remove the `calming` class on the reticle and the centre dot. */
export function markCalming(state: GameState, ...els: (HTMLElement | null | undefined)[]): void {
  style();
  const on = aimCalming(state);
  aimCalmStats.on = on;
  for (const el of els) el?.classList.toggle('calming', on);
  // S-9085f3c: the arc lives inside the reticle (the first element), so the HUD needs no new line
  const ring = els[0];
  if (!ring) return;
  const p = on ? calmProgress(state) : 0;
  aimCalmStats.arc = p;
  setArc(ring, on, p);
  // S-84accb6: the lasso (no ring) — the arc goes around the centre dot (the second element);
  // S-6df79c1: so does any aim without a visible ring (the sling in Family), for the creature it is aimed at
  const dot = els[1];
  if (!dot) return;
  const lp = lassoCalm(state);
  aimCalmStats.lasso = lp;
  const dp = dotCalm(lp, ring.hidden, p);
  aimCalmStats.dot = dp;
  dot.classList.toggle('dot-calming', dp > 0);
  setArc(dot, dp > 0, dp);
}

/** S-6df79c1: the centre-dot arc — the lasso's catch first, else the aim target's calm when no ring is drawn. */
export function dotCalm(lasso: number, ringHidden: boolean, aim: number): number {
  return lasso > 0 ? lasso : ringHidden ? aim : 0;
}

function setArc(host: HTMLElement, on: boolean, p: number): void {
  let arc = host.querySelector<HTMLElement>('.b1-calm-arc');
  if (!arc && on) {
    arc = document.createElement('div');
    arc.className = 'b1-calm-arc';
    host.appendChild(arc);
  }
  if (arc) arc.style.setProperty('--calm', p.toFixed(3));
}

/** S-84accb6: how calm the creature a lasso throw would catch is, 0..1; 0 without a lasso or a calming target. */
export function lassoCalm(state: GameState): number {
  return calmProgress(state, lassoTargetId(state));
}

/** S-9085f3c: how far the aimed creature has calmed, 0..1 (1 - bar / barMax); 0 when it is not calming. */
export function calmProgress(state: GameState, id: string | null | undefined = state.aimTargetId): number {
  if (!aimCalming(state, id)) return 0;
  const [kind, uid] = id!.split(':');
  const c = state.combat!;
  const t = kind === 'mob' ? c.mobs.find((m) => m.uid === uid) : (c.bosses ?? []).find((b) => b.uid === uid);
  return t ? Math.min(1, Math.max(0, 1 - t.bar / t.barMax)) : 0;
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
