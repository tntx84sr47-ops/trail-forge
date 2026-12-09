/* ==== LEAD ==== S-0519d4d: orphan worlds. The old create-retry bug (join_slow → second createRoom) left empty extra worlds that
   count toward the host's cap of 5. This module only DECIDES what is an orphan; the hub deletes nothing by itself:
   the host asks for the list, confirms, and the hub re-checks every code right before removing it.
   A world is an orphan only when ALL of this holds (any doubt = it is kept):
   - persistent, hosted by the asker, nobody but the host ever joined, no socket is in it now;
   - older than ORPHAN_MIN_AGE_MS (a world made a minute ago is not "forgotten");
   - its saved snapshot is readable and shows < ORPHAN_MAX_SIMTIME seconds of play and no piece a player placed;
   - a world with NO saved snapshot at all is an orphan too (it was made but never ticked/saved). */
export const ORPHAN_MIN_AGE_MS = 10 * 60_000;
export const ORPHAN_MAX_SIMTIME = 120;

export interface OrphanRoom {
  code: string;
  name: string;
  host: string;
  members: string[];
  created: number;
  temp?: boolean;
}
export interface OrphanLine {
  code: string;
  name: string;
  created: number;
}

/** Saved room snapshot (JSON of the game: `{ state, … }`) → is it untouched? Unreadable / unexpected shape = NOT untouched (kept). */
export function untouchedSnapshot(saved: string | undefined): boolean {
  if (saved === undefined) return true;
  let st: { simTime?: unknown; builds?: unknown } | undefined;
  try {
    st = (JSON.parse(saved) as { state?: typeof st }).state;
  } catch {
    return false;
  }
  if (!st || typeof st !== 'object') return false;
  const t = typeof st.simTime === 'number' ? st.simTime : NaN;
  if (!(t < ORPHAN_MAX_SIMTIME)) return false;
  if (!Array.isArray(st.builds)) return false;
  return !st.builds.some((b: { native?: boolean; owner?: string }) => !b?.native || !!b?.owner);
}

/** Is this room an orphan right now? `online` = sockets inside it. */
export function isOrphan(r: OrphanRoom, pid: string, saved: string | undefined, online: number, now: number): boolean {
  if (r.temp || r.host !== pid || online > 0) return false;
  if (r.members.some((id) => id !== pid)) return false;
  if (now - r.created < ORPHAN_MIN_AGE_MS) return false;
  return untouchedSnapshot(saved);
}
