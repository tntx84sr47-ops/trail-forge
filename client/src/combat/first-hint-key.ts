/**
 * S-1f4a94a — the first-fight controls card (weapon-chip.ts) is counted per rule set, as the bold first-fight overlay
 * (S-f4b6f34): the gentle worlds (Family / Classic: aim, red ring, Fire calms) share one card, Hardcore (Strike, Fire,
 * step out of the ground circle) has its own, so a person who learned the calm controls still gets the Hardcore ones
 * at their first Hardcore fight. Per-person keys (hint-scope HINT_KEYS), cleared by the parent hint reset.
 * Pure except the store passed in.
 */
import { hardcoreRules } from '../../../shared/combat/rules.ts';

export const FIRST_HINT_KEY = 'tf.b1.firstFightHint';
export const FIRST_HINT_KEY_HC = 'tf.b1.firstFightHint.hc';

type RulesIn = Parameters<typeof hardcoreRules>[0];
type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The key of the rule set this world plays by. */
export const hintKeyFor = (state: RulesIn): string => (hardcoreRules(state) ? FIRST_HINT_KEY_HC : FIRST_HINT_KEY);

const read = (store: Store | null, k: string): boolean => {
  try {
    return store?.getItem(k) === '1';
  } catch {
    return false;
  }
};

/** Has the card of either rule set been shown on this device? (the bolder-zones tip waits for one of them) */
export const anyFirstHint = (store: Store | null): boolean => read(store, FIRST_HINT_KEY) || read(store, FIRST_HINT_KEY_HC);

/** Remembers per rule set; `seen` re-reads the device key when the rule set changes, and while unseen (profile swaps). */
export class FirstHintGate {
  private key = '';
  private shown = false;

  private readonly store: Store | null;

  constructor(store: Store | null) {
    this.store = store;
  }

  /** Was the card for this world's rule set already shown? */
  seen(state: RulesIn): boolean {
    const k = hintKeyFor(state);
    if (k !== this.key) { this.key = k; this.shown = read(this.store, k); }
    else if (!this.shown && read(this.store, k)) this.shown = true; // a profile swap (hint-scope) put the key back: this person saw it
    return this.shown;
  }

  /** The card was said now. */
  mark(state: RulesIn): void {
    this.key = hintKeyFor(state);
    this.shown = true;
    try {
      this.store?.setItem(this.key, '1');
    } catch {
      /* private mode: once per session */
    }
  }

  /** The parent hint reset (the keys are already cleared). */
  reset(): void {
    this.shown = false;
    this.key = '';
  }
}
