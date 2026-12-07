/**
 * CQ2/CQ3 cues — one short banner line (RU / EN) when a creature does something new that the player should read:
 * - `mob:interrupt` (CQ3-3, Hardcore): your hammer knocked a wind-up out;
 * - `boss:startle` (CQ2-d): the White Elk startled at someone running — stand still and crouch;
 * - `mob:deep` (CQ2-c): the pike darted off to deep water after its lunge (it will be back);
 * - `mob:rammed` / `mob:stunned` (K4): a charging boar hit a person standing their ground (reels 1 s) or a tree (3 s);
 * - `boss:stagger` with how = break (CQ3-4): the hammer broke a boss's poise — everyone hit it now;
 * - standing in a net / lasso patch (CQ2-e2, checked every frame by `frame`): tangled — wade out to the side.
 * Each line at most every GAP_SEC, and it waits while the banner shows something else. No new sound (CLAUDE.md:
 * new sounds must be realistic; these are text only). Pure (no DOM): boss-render passes the banner's `say`.
 */
export const CUE_GAP_SEC = 12;
export const CUE_SEC = 2.2;
/** tactics.ts PATCH_R (not imported: this file stays free of game modules). */
export const TANGLE_R = 1.5;

const LINES: Record<string, [string, string]> = {
  interrupt: ['Замах сбит! 🔨', 'Wind-up knocked out! 🔨'],
  startle: ['Лось испугался бега — замри и присядь', 'The elk startled at your running — stand still and crouch'],
  deep: ['Щука ушла на глубину — она вернётся', 'The pike darted into deep water — it will be back'],
  break: ['Стойка пробита — бейте все вместе!', 'Poise broken — everyone hit it now!'],
  tangle: ['Запутался в сети — выбирайся в сторону', 'Tangled in a net — wade out to the side'],
  rammed: ['Кабан врезался и опешил — отойди в сторону', 'The boar rammed into you and reels — step aside'],
  stunned: ['Кабан влетел в дерево — оглушён', 'The boar ran into a tree — stunned'],
};

export const cueStats = { events: 0, shown: 0, last: '' };

export type CueKind = keyof typeof LINES;

/** The cue an event asks for (null = none). */
export function cueOf(ev: { type: string; name?: string; mob?: string; boss?: string; pid?: string; how?: string }, me: string): CueKind | null {
  if (ev.type === 'mob' && ev.name === 'interrupt') return !ev.pid || ev.pid === me ? 'interrupt' : null;
  if (ev.type === 'boss' && ev.name === 'startle') return 'startle';
  if (ev.type === 'mob' && ev.name === 'deep' && ev.mob === 'touched_pike') return 'deep';
  if (ev.type === 'mob' && (ev.name === 'rammed' || ev.name === 'stunned') && ev.mob === 'touched_boar') return ev.name;
  if (ev.type === 'boss' && ev.name === 'stagger' && ev.how === 'break') return 'break';
  return null;
}

export class BehaviourCues {
  private since: Record<string, number> = {};

  tick(dt: number): void {
    for (const k of Object.keys(this.since)) this.since[k]! += dt;
  }

  /** Every frame: the player standing in a net / lasso patch → the tangle line (same gap rule). */
  frame(state: { player: { position: { x: number; z: number } }; combat?: unknown }, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    const webs = (state.combat as { webs?: { x: number; z: number; kind: string }[] } | undefined)?.webs;
    if (!webs?.length) return null;
    const p = state.player.position;
    if (!webs.some((w) => w.kind === 'net' && Math.hypot(w.x - p.x, w.z - p.z) < TANGLE_R)) return null;
    return this.on('tangle', ru, say, blocked);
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
