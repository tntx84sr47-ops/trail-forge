/**
 * S-a9f217c — the bold danger-zone overlay (CQ4-6 tele-aid: black-and-white outline, hatching, time front) is on by
 * default during a person's first fight, so a new player learns the circles where they read best; afterwards it follows
 * the contrast / colorblind switches as before. The first fight is over after FIGHT_GAP s with no creature fighting near
 * the player (after at least one fight). Then a per-person key (hint-scope HINT_KEYS, so Dad and the daughter each get
 * theirs; the parent hint reset brings it back) keeps it off. The «bolder danger zones» tip (S-be00b74) waits until then.
 * S-f4b6f34: counted per rule set — the gentle worlds (Family / Classic: calm, capture) share one first fight, Hardcore
 * (real harm, adults) has its own, so the first Hardcore fight is bold again even after many gentle ones. Separate key
 * FIRST_AID_KEY_HC (also per person and reset by the parent hint reset).
 * Pure except localStorage: boss-render ticks it once per frame, mob-render and boss-render read `on`.
 */
import type { GameState } from '../../../shared/types.ts';
import { hardcoreRules } from '../../../shared/combat/rules.ts';
import { hintEpoch } from './hint-reset';

export const FIRST_AID_KEY = 'tf.b1.firstFightAid';
export const FIRST_AID_KEY_HC = 'tf.b1.firstFightAid.hc'; // S-f4b6f34

/** S-f4b6f34: the key of the rule set this world plays by. */
export const aidKey = (state: Parameters<typeof hardcoreRules>[0]): string => (hardcoreRules(state) ? FIRST_AID_KEY_HC : FIRST_AID_KEY);
export const FIGHT_GAP = 8;
const MOB_R = 14;
const BOSS_R = 30;
const MOB_FIGHT = new Set(['notice', 'approach', 'telegraph', 'attack', 'recover']);
const BOSS_FIGHT = new Set(['approach', 'telegraph', 'attack', 'recover', 'stagger', 'phase']);
export const firstAidStats = { on: false, fought: false, ended: 0, key: FIRST_AID_KEY };

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const deviceStore = (): Store | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

/** Is a creature fighting near the local player right now? */
export function inFight(state: Pick<GameState, 'combat' | 'player'>): boolean {
  const p = state.player.position;
  const near = (x: number, z: number, r: number) => Math.hypot(x - p.x, z - p.z) <= r;
  for (const m of state.combat?.mobs ?? []) if (MOB_FIGHT.has(m.mode) && near(m.x, m.z, MOB_R)) return true;
  for (const b of state.combat?.bosses ?? []) if (BOSS_FIGHT.has(b.mode) && near(b.x, b.z, BOSS_R)) return true;
  return false;
}

export class FirstFightAid {
  private done: boolean;
  private fought = false;
  private quiet = 0;
  private epoch = hintEpoch.n;
  private key = FIRST_AID_KEY; // S-f4b6f34: the rule set of the last tick
  private readonly store: Store | null;

  constructor(store: Store | null = deviceStore()) {
    this.store = store;
    this.done = this.read();
  }

  private read(): boolean {
    try {
      return this.store?.getItem(this.key) === '1';
    } catch {
      return false; // unreadable: on for this session's first fight
    }
  }

  /** The overlay is on by default now. */
  get on(): boolean {
    return !this.done;
  }

  /** Once per frame. Returns `on`. */
  tick(state: Pick<GameState, 'combat' | 'player'> & Partial<Pick<GameState, 'familyMode' | 'parental'>>, dt: number): boolean {
    const key = aidKey(state);
    if (key !== this.key) { this.key = key; this.done = this.read(); this.fought = false; this.quiet = 0; } // S-f4b6f34 the other rule set
    if (this.epoch !== hintEpoch.n) { this.epoch = hintEpoch.n; this.done = false; this.fought = false; this.quiet = 0; } // S-bec0ae1 parent reset
    else if (!this.done && this.read()) this.done = true; // another profile swap (hint-scope) put the key back
    if (!this.done) {
      if (inFight(state)) {
        this.fought = true;
        this.quiet = 0;
      } else if (this.fought && (this.quiet += dt) >= FIGHT_GAP) {
        this.done = true;
        firstAidStats.ended++;
        try {
          this.store?.setItem(this.key, '1');
        } catch {
          /* ignore */
        }
      }
    }
    firstAidStats.on = !this.done;
    firstAidStats.fought = this.fought;
    firstAidStats.key = this.key;
    return !this.done;
  }
}

/** One per phone: boss-render ticks it, both renderers read it for the overlay. */
export const firstFightAid = new FirstFightAid();

/**
 * S-ed05fea — a one-line legend for the bold zones, once per session while the first-fight overlay is on, at the first
 * danger circle that shows: what the white line means. Waits while the banner is busy (the first-fight hint first).
 * S-c6c3fc7: hit after that, still in the first fight → the line once more.
 */
export const legendStats = { shown: 0, last: '', again: 0 };

export function legendLine(ru: boolean): string {
  return ru ? 'Белая линия бежит к краю круга — когда дойдёт, будет удар. Выйди из круга!' : 'The white line runs to the edge — when it gets there, the hit comes. Step out!';
}

export class FirstFightLegend {
  private told = false;
  private seen = -1;
  private due = false;
  /** S-c6c3fc7: hit inside a circle after the legend was said → say it once more (still in the first fight). */
  private again = 0; // 0 = not yet, 1 = due, 2 = said again

  /** A hit on the local player (gentle `tire`, Hardcore `hurt`). */
  hit(): void {
    if (this.told && this.again === 0) this.again = 1;
  }

  /** Every frame. `telegraphs`: running count of danger circles drawn (feelStats.telegraphs). */
  tick(aidOn: boolean, telegraphs: number, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    if (this.seen >= 0 && telegraphs > this.seen) this.due = true;
    this.seen = telegraphs;
    if (this.told && this.again === 1 && aidOn && !blocked) {
      this.again = 2;
      const l2 = legendLine(ru);
      legendStats.shown++;
      legendStats.again++;
      legendStats.last = l2;
      say(l2, 5);
      return l2;
    }
    if (this.told || !aidOn || !this.due || blocked) return null;
    this.told = true;
    const line = legendLine(ru);
    legendStats.shown++;
    legendStats.last = line;
    say(line, 5);
    return line;
  }
}

/**
 * S-d7450bf — at the first Hardcore fight (the bold zones are back for it, S-f4b6f34) one line says what is different
 * there: RU «Hardcore: здесь удары ранят по-настоящему — следи за здоровьем и выходи из кругов» / EN "Hardcore: hits
 * hurt for real here — watch your health and step out of the circles". Once, when that fight starts, before the
 * white-line legend; never in Family / Classic (nothing hurts there).
 */
export const hcCardStats = { shown: 0, last: '' };

export function hcCardLine(ru: boolean): string {
  return ru ? 'Hardcore: здесь удары ранят по-настоящему — следи за здоровьем и выходи из кругов' : 'Hardcore: hits hurt for real here — watch your health and step out of the circles';
}

export class HardcoreFirstCard {
  private told = false;

  /** Every frame, after `firstFightAid.tick`. `aid`: firstAidStats. Returns the line said, if any. */
  tick(aid: { on: boolean; fought: boolean; key: string }, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    if (this.told || !aid.on || !aid.fought || aid.key !== FIRST_AID_KEY_HC || blocked) return null;
    this.told = true;
    const line = hcCardLine(ru);
    say(line, 5);
    hcCardStats.shown++;
    hcCardStats.last = line;
    return line;
  }
}
