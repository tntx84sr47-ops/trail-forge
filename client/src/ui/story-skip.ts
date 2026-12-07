/**
 * LEAD QUEST-UX-1 / Q-A — "Skip all" for story windows, the Story mode setting and the Recap.
 *  - Skip all closes the card on screen and every non-choice card queued behind it; it STOPS at a card that has choices:
 *    the window where you pick an action is never skipped.
 *  - Story mode: 'full' (default) shows cards; 'skip' closes every non-choice card by itself the moment it would open.
 *  - Nothing is lost: every card, shown or skipped, is kept in the Recap (last 30 entries) that the Quest log shows.
 * Pure browser-side; the game state is only touched through the existing commands (questScene / storySkip).
 */
export type StoryMode = 'full' | 'skip';
export interface RecapEntry { id: string; who: string; text: string; t: number }

const MODE_KEY = 'tf-story-mode';
const RECAP_KEY = 'tf-story-recap';
export const RECAP_MAX = 30;

const store = (): Storage | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };

export function storyMode(): StoryMode {
  return store()?.getItem(MODE_KEY) === 'skip' ? 'skip' : 'full';
}
export function setStoryMode(m: StoryMode): void {
  try { store()?.setItem(MODE_KEY, m); } catch { /* private mode: setting lasts until reload */ }
  memMode = m;
}
let memMode: StoryMode | null = null;
export const currentStoryMode = (): StoryMode => memMode ?? storyMode();

export function recapList(): RecapEntry[] {
  try {
    const v = JSON.parse(store()?.getItem(RECAP_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((e): e is RecapEntry => !!e && typeof e.id === 'string' && typeof e.text === 'string') : [];
  } catch { return []; }
}

/** Append the lines of one card (deduplicated by `id`); keeps the last RECAP_MAX lines. */
export function recapPush(id: string, lines: { who: string; text: string }[], now = Date.now()): void {
  if (!lines.length) return;
  const cur = recapList();
  if (cur.some((e) => e.id === id)) return;
  const next = [...cur, ...lines.map((l, i) => ({ id: i === 0 ? id : `${id}#${i}`, who: l.who, text: l.text, t: now }))];
  // the dedup key of a card is its first line's id; the others only keep order
  try { store()?.setItem(RECAP_KEY, JSON.stringify(next.slice(-RECAP_MAX))); } catch { /* ignore */ }
}

/** Loop guard shared by both skip-all loops: stops when a pass made no progress (online state arrives later). */
export function skipLoop(step: () => string | null, max = 40): number {
  let n = 0;
  let last: string | null = null;
  while (n < max) {
    const key = step();
    if (key === null || key === last) break;
    last = key;
    n++;
  }
  return n;
}
