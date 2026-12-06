/**
 * WORLD W-A1 (owner: "distant doors / houses strobe"): hysteresis for distance switches, three-free (root tests).
 *
 * Before, a building switched full ↔ mid ↔ far exactly at 40 / 80 m and joined or left the drawn set exactly at
 * 160 m or at the 28th rank. Standing or walking along such an edge (or two buildings swapping ranks as you walk)
 * dropped and rebuilt the mesh every frame or two: a strobe. Now every switch has a ±BAND dead zone: a building goes
 * coarser only past edge·(1 + BAND) and finer only inside edge·(1 − BAND); one already drawn stays drawn until it is
 * past maxD·(1 + BAND); a newcomer takes the place of the farthest drawn one only if nearer by more than BAND of its
 * distance. Same idea as three.js LOD.hysteresis (r160+), which we can't use directly here because the levels are
 * built lazily, not kept as children.
 */
export const LOD_BAND = 0.12;

/** Level for distance d given ascending edges (level i up to edges[i]); prev = the level drawn now (undefined: none). */
export function bandLevel(prev: number | undefined, d: number, edges: readonly number[], band = LOD_BAND): number {
  let raw = 0;
  while (raw < edges.length && d > edges[raw]!) raw++;
  if (prev === undefined || prev === raw || !(prev >= 0 && prev <= edges.length)) return raw;
  let l = prev;
  if (raw > prev) {
    while (l < raw && d > edges[l]! * (1 + band)) l++;
  } else {
    while (l > raw && d < edges[l - 1]! * (1 - band)) l--;
  }
  return l;
}

/**
 * Which items to draw: at most maxN within maxD, sticky. `shown` = ids drawn last frame. Returns the list sorted by
 * distance. Items already shown keep their place until past maxD·(1 + band) or squeezed out by the cap.
 */
export function bandKeep<T extends { id: string; d: number }>(
  list: readonly T[],
  shown: ReadonlySet<string>,
  maxD: number,
  maxN: number,
  band = LOD_BAND,
): T[] {
  if (!(maxN > 0)) return [];
  const keep = list.filter((x) => shown.has(x.id) && x.d <= maxD * (1 + band)).sort((a, b) => a.d - b.d);
  const fresh = list.filter((x) => !shown.has(x.id) && x.d < maxD).sort((a, b) => a.d - b.d);
  while (keep.length > maxN) keep.pop();
  for (const c of fresh) {
    if (keep.length < maxN) {
      keep.push(c);
      continue;
    }
    const far = keep[keep.length - 1]!;
    if (c.d < far.d * (1 - band)) {
      keep[keep.length - 1] = c;
      keep.sort((a, b) => a.d - b.d);
    } else break; // fresh is sorted: nobody after this one is nearer
  }
  return keep.sort((a, b) => a.d - b.d);
}
