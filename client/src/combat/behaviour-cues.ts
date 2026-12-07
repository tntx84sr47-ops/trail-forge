/**
 * CQ2/CQ3 cues — one short banner line (RU / EN) when a creature does something new that the player should read:
 * - `mob:interrupt` (CQ3-3, Hardcore): your hammer knocked a wind-up out;
 * - `boss:startle` (CQ2-d): the White Elk startled at someone running — stand still and crouch;
 * - `mob:deep` (CQ2-c): the pike darted off to deep water after its lunge (it will be back);
 * - `boss:stagger` with how = break (CQ3-4): the hammer broke a boss's poise — everyone hit it now.
 * Each line at most every GAP_SEC, and it waits while the banner shows something else. No new sound (CLAUDE.md:
 * new sounds must be realistic; these are text only). Pure (no DOM): boss-render passes the banner's `say`.
 */
export const CUE_GAP_SEC = 12;
export const CUE_SEC = 2.2;

const LINES: Record<string, [string, string]> = {
  interrupt: ['Замах сбит! 🔨', 'Wind-up knocked out! 🔨'],
  startle: ['Лось испугался бега — замри и присядь', 'The elk startled at your running — stand still and crouch'],
  deep: ['Щука ушла на глубину — она вернётся', 'The pike darted into deep water — it will be back'],
  break: ['Стойка пробита — бейте все вместе!', 'Poise broken — everyone hit it now!'],
};

export const cueStats = { events: 0, shown: 0, last: '' };

export type CueKind = keyof typeof LINES;

/** The cue an event asks for (null = none). */
export function cueOf(ev: { type: string; name?: string; mob?: string; boss?: string; pid?: string; how?: string }, me: string): CueKind | null {
  if (ev.type === 'mob' && ev.name === 'interrupt') return !ev.pid || ev.pid === me ? 'interrupt' : null;
  if (ev.type === 'boss' && ev.name === 'startle') return 'startle';
  if (ev.type === 'mob' && ev.name === 'deep' && ev.mob === 'touched_pike') return 'deep';
  if (ev.type === 'boss' && ev.name === 'stagger' && ev.how === 'break') return 'break';
  return null;
}

export class BehaviourCues {
  private since: Record<string, number> = {};

  tick(dt: number): void {
    for (const k of Object.keys(this.since)) this.since[k]! += dt;
  }

  /** Returns the line shown, or null. */
  on(kind: CueKind | null, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    if (!kind) return null;
    cueStats.events++;
    if (blocked || (this.since[kind] ?? Infinity) < CUE_GAP_SEC) return null;
    const text = ru ? LINES[kind]![0] : LINES[kind]![1];
    say(text, CUE_SEC);
    this.since[kind] = 0;
    cueStats.shown++;
    cueStats.last = text;
    return text;
  }
}
