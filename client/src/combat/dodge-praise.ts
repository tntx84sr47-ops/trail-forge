/**
 * C-B1j — praise when the player steps out of a creature's wind-up in time (shared rules event `mob:dodged`, its
 * `how` = the player id). Family / Classic only, RU / EN, a short banner line that rotates through a few words,
 * never more often than every GAP_SEC, so a child learns "step away while it winds up" by being cheered for it.
 * Pure (no DOM): boss-render passes the banner's `say`.
 */
const LINES: [string, string][] = [
  ['Увернулся! ✨', 'Dodged! ✨'],
  ['Ловко! 👟', 'Nice move! 👟'],
  ['Отличный шаг! 🌟', 'Well stepped! 🌟'],
];
export const GAP_SEC = 15;
export const PRAISE_SEC = 1.8;

export const dodgeStats = { events: 0, shown: 0, last: '' };

export class DodgePraise {
  private since = Infinity;
  private n = 0;

  /** Every frame (time since the last praise). */
  tick(dt: number): void {
    this.since += dt;
  }

  /** A `mob:dodged` event. Returns the line shown, or null. */
  onDodge(who: string | undefined, me: string, gentle: boolean, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    if (who !== me) return null;
    dodgeStats.events++;
    if (!gentle || blocked || this.since < GAP_SEC) return null;
    const l = LINES[this.n++ % LINES.length]!;
    const text = ru ? l[0] : l[1];
    say(text, PRAISE_SEC);
    this.since = 0;
    dodgeStats.shown++;
    dodgeStats.last = text;
    return text;
  }
}
