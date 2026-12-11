/**
 * S-d002f2c + S-6b586dc — Fire with a broken sling (or lasso) used to be silent: the shared fire block refuses the
 * throw (use-wear.ts `throwUse`, Classic / Hardcore only; Family still throws) and only the generic «Инструмент сломан»
 * toast appears. Now the miss is felt and explained:
 *  - a soft dull wooden clack (the existing 'hit-wood' sample, quiet and pitched down — no new sound);
 *  - one COMBAT line that says how to fix it: RU «Праща сломана — нажми на неё внизу ещё раз, чтобы починить» /
 *    EN "The sling is broken — tap it again on the bar below to repair" (a second tap on the active broken hotbar
 *    slot opens the repair overlay, hotbar-broken.ts `repairKeyOnTap`).
 * The line is said at most once every LINE_GAP_S seconds (wall clock) so repeated taps on Fire do not spam it; the
 * clack plays on every refused throw. Pure (no three.js, no DOM): boss-render passes `say`, `play` and the clock.
 */
import type { GameEvent } from '../../../shared/types.ts';

export const LINE_GAP_S = 15;
export const CLACK_GAIN = 0.32;
export const CLACK_PITCH = 0.72;
export const brokenThrowStats = { clacks: 0, lines: 0, last: '', frays: 0 };

/**
 * S-1bc7580 — before a bow / crossbow breaks: ITEMS' wear says «10 %» once (toast.wear10); COMBAT adds what it means
 * for a string and what to do, on the top banner: RU «Тетива лука перетирается — почини его, пока не порвалась» /
 * EN "The bow string is fraying — repair it before it snaps" (crossbow wording too; S-be6c420: sling cord, lasso rope).
 */
export function frayLine(ev: GameEvent, ru: boolean): string | null {
  if (ev.type !== 'toast' || ev.key !== 'toast.wear10') return null;
  const item = (ev as { args?: { item?: unknown } }).args?.item;
  if (item === 'bow') return ru ? 'Тетива лука перетирается — почини его, пока не порвалась' : 'The bow string is fraying — repair it before it snaps';
  if (item === 'crossbow') return ru ? 'Тетива арбалета перетирается — почини его, пока не порвалась' : 'The crossbow string is fraying — repair it before it snaps';
  // S-be6c420: the sling cord and the lasso rope too
  if (item === 'sling') return ru ? 'Шнур пращи перетирается — почини её, пока он не порвался' : 'The sling cord is fraying — repair it before it snaps';
  if (item === 'lasso') return ru ? 'Верёвка лассо перетирается — почини его, пока она не порвалась' : 'The lasso rope is fraying — repair it before it snaps';
  return null;
}

const THROWN = new Set(['sling', 'lasso', 'bow', 'crossbow']); // S-a3f9d80: bows and crossbows wear per shot too

/** The thrown tool a «tool broken» toast is about, or null. */
export function brokenThrowTool(ev: GameEvent): string | null {
  if (ev.type !== 'toast' || ev.key !== 'toast.tool_broken') return null;
  const item = (ev as { args?: { item?: unknown } }).args?.item;
  return typeof item === 'string' && THROWN.has(item) ? item : null;
}

export function brokenThrowLine(tool: string, ru: boolean): string {
  if (tool === 'bow') return ru ? 'Лук сломан — нажми на него внизу ещё раз, чтобы починить' : 'The bow is broken — tap it again on the bar below to repair';
  if (tool === 'crossbow') return ru ? 'Арбалет сломан — нажми на него внизу ещё раз, чтобы починить' : 'The crossbow is broken — tap it again on the bar below to repair';
  if (tool === 'lasso') return ru ? 'Лассо сломано — нажми на него внизу ещё раз, чтобы починить' : 'The lasso is broken — tap it again on the bar below to repair';
  return ru ? 'Праща сломана — нажми на неё внизу ещё раз, чтобы починить' : 'The sling is broken — tap it again on the bar below to repair';
}

export class BrokenThrowCue {
  private lastLine = -1e9;

  /** Call for every game event. Returns true when the event was a refused throw. */
  handle(ev: GameEvent, ru: boolean, now: number, play: () => void, say: (text: string, sec: number) => void): boolean {
    const tool = brokenThrowTool(ev);
    if (!tool) return false;
    play();
    brokenThrowStats.clacks++;
    if (now - this.lastLine >= LINE_GAP_S) {
      this.lastLine = now;
      const line = brokenThrowLine(tool, ru);
      say(line, 4);
      brokenThrowStats.lines++;
      brokenThrowStats.last = line;
    }
    return true;
  }
}
