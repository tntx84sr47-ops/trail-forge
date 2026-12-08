/**
 * LIVEOPS S-5951608 (pure, no DOM / i18n): what the game does when the room server refuses this phone with
 * 'hardcore_adults_only' outside the start screen — e.g. the hub's auto-enter on hello put a child profile back
 * into the Hardcore world its player key last stood in. Before: the error had no message at all and a phone that
 * booted into that online world sat in a world that never arrived.
 *  - 'none'  : another event, or the Together panel is open (it shows its own inline error line).
 *  - 'toast' : played locally: show the 'adults only' plate, stay where we are.
 *  - 'leave' : booted into that online world: show the plate, forget the room (no retry loop) and go back to the
 *              local world; the start screen shows the same plate after the reload.
 */
export type AdultsOnlyAction = 'none' | 'toast' | 'leave';

export const ADULTS_ONLY = 'hardcore_adults_only';
/** How long the plate stays up before the reload (ms): long enough for a 9-year-old to read a short line. */
export const LEAVE_AFTER_MS = 4500;

export function adultsOnlyAction(e: { k: string; code?: string }, s: { inNetWorld: boolean; panel: string | null }): AdultsOnlyAction {
  if (e.k !== 'error' || e.code !== ADULTS_ONLY) return 'none';
  if (s.inNetWorld) return 'leave';
  return s.panel === 'together' ? 'none' : 'toast';
}
