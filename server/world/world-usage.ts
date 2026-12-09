/* LEAD ORPHAN-1 (board S-0519d4d): which hosted worlds look UNUSED.
 * Until the start-flow bug was fixed, every «New world» could leave a second, never-played world on the server that ate one of the
 * family's 5 slots. Nothing may delete a family world by itself (rule), so the family just gets to SEE it: for each world the game
 * minutes that were actually played in it and how many people ever joined. Pure helpers; the hub keeps `Room.played` (minutes). */

/** Played minutes out of a stored snapshot (`{state:{simTime}}`, seconds); undefined when it cannot be read. Never throws. */
export function playedFromSnapshot(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  try {
    const t = (JSON.parse(raw) as { state?: { simTime?: unknown } }).state?.simTime;
    return typeof t === 'number' && Number.isFinite(t) && t >= 0 ? Math.floor(t / 60) : undefined;
  } catch {
    return undefined;
  }
}

export { UNUSED_MINUTES, looksUnused } from '../../shared/world-hint.ts';

/** Minutes to store on the room: only a change of at least a minute is worth a roster write. */
export function nextPlayed(prev: number | undefined, simTimeSec: number): number | undefined {
  if (!Number.isFinite(simTimeSec) || simTimeSec < 0) return undefined;
  const m = Math.floor(simTimeSec / 60);
  return prev === undefined || m > prev ? m : undefined;
}

/** Fill `played` for rooms that do not have it yet (rooms made before this guard), from their stored snapshot. True when any changed. */
export async function fillPlayed(
  rooms: Record<string, { code: string; temp?: boolean; played?: number }>,
  getSnap: (code: string) => Promise<string | undefined>,
): Promise<boolean> {
  let changed = false;
  for (const r of Object.values(rooms)) {
    if (r.temp || r.played !== undefined) continue;
    const m = playedFromSnapshot(await getSnap(r.code));
    if (m !== undefined) {
      r.played = m;
      changed = true;
    }
  }
  return changed;
}
