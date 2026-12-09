/**
 * LEAD STORY-SUBS stage 1 (owner idea S-8dbca3c + S-dc15864): the story as SUBTITLES, not a dialogue window.
 * Story mode «subs»: a card line shows as one or two lines at the bottom (speaker name in colour, no box, no buttons), the hero
 * can keep walking, the line goes away by itself after a reading time that follows its length and the reader's speed
 * (slow / normal / fast, for kids who read slowly), and a tap on it moves on at once. A card WITH choices keeps its window on the
 * last line (a choice needs buttons); the lines before it are subtitles. Every line still lands in the Recap.
 * Pure logic first (tested); DOM helpers below. Nothing here touches the game state: it only sends the existing storyAdvance.
 */
import { readMs as baseReadMs } from '../../../shared/subtitle.ts';

export type ReadSpeed = 'slow' | 'normal' | 'fast';
export const SPEED_FACTOR: Record<ReadSpeed, number> = { slow: 1.7, normal: 1, fast: 0.75 };
export const READ_MIN_MS = 2500;
export const READ_MAX_MS = 20000;

export const asSpeed = (v: unknown): ReadSpeed => (v === 'slow' || v === 'fast' ? v : 'normal');

/** How long one line stays: the shared D-1 time (shared/subtitle.ts, quest scenes use it too) scaled by the reader's speed. */
export function readMs(text: string, speed: ReadSpeed = 'normal'): number {
  return Math.round(Math.min(READ_MAX_MS, Math.max(READ_MIN_MS, baseReadMs([...text].length) * SPEED_FACTOR[speed])));
}

/** Should this card line be a subtitle (true) or the old window (false)? */
export function asSubtitle(mode: string, card: { idx: number; lines: string[]; choices: unknown[] }): boolean {
  if (mode !== 'subs') return false;
  const last = card.idx >= card.lines.length - 1;
  return !(card.choices.length && last);
}

/** One timer per shown line. `tick` returns true when it is time to move on; after firing it waits 1 s before it can fire again (a slow online round trip). */
export class SubsClock {
  private key = '';
  private t0 = 0;
  private due = 0;
  tick(key: string, text: string, speed: ReadSpeed, now: number): boolean {
    if (key !== this.key) {
      this.key = key;
      this.t0 = now;
      this.due = readMs(text, speed);
      return false;
    }
    if (now - this.t0 < this.due) return false;
    this.t0 = now;
    this.due = 1000;
    return true;
  }
  /** Forget the line (the bar was hidden): the next one starts a fresh reading time. */
  reset(): void {
    this.key = '';
  }
}

export function subsHtml(who: string, icon: string, text: string, mine: boolean, more: boolean): string {
  const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  return `<span class="ss-who">${esc(icon)} ${esc(who)}</span> <span class="ss-text">${esc(text)}</span>${mine ? `<span class="ss-next">${more ? '▸' : '✓'}</span>` : ''}`;
}

let cssDone = false;
export function ensureSubsCss(): void {
  if (cssDone || typeof document === 'undefined') return;
  cssDone = true;
  const s = document.createElement('style');
  s.id = 'lead-subs-css';
  s.textContent = `.story-subs{position:absolute;z-index:8;left:50%;transform:translateX(-50%);bottom:max(14px,calc(env(safe-area-inset-bottom) + 8px));width:min(560px,70vw);text-align:center;color:#fff;font:600 16px/1.35 'Source Serif 4',Georgia,serif;text-shadow:0 1px 3px #000,0 0 8px rgba(0,0,0,.85);pointer-events:auto;touch-action:manipulation;padding:6px 10px;min-height:32px}
.story-subs[hidden]{display:none}.story-subs.watch{pointer-events:none;opacity:.85}.ss-who{font:700 12px Outfit,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#bfe3d2;margin-right:6px}.ss-next{margin-left:8px;opacity:.7}
@media (max-width:420px){.story-subs{font-size:14px;width:76vw}}`;
  document.head.append(s);
}
