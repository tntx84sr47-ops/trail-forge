/**
 * LIVEOPS S-920c501 (pure): «Папа просит: Дерево» on a child's phone — where is the nearest crate that holds it?
 * Crates are ordinary placed builds (shared/container.ts); only those with at least one of the item count.
 * Returns the box and its distance, or null (no such box: the toast stays a plain line).
 */
export const ASK_WHERE_MAX_M = 250;

type Row = { id: string; qty: number };
type Build = { id: string; x: number; z: number; store?: { slots: Row[] } };

export function nearestBoxWith(builds: readonly Build[], item: string, from: { x: number; z: number }, containerIds: ReadonlySet<string>): { x: number; z: number; d: number } | null {
  let best: { x: number; z: number; d: number } | null = null;
  for (const b of builds) {
    if (!containerIds.has(b.id)) continue;
    if (!(b.store?.slots ?? []).some((r) => r.id === item && r.qty > 0)) continue;
    const d = Math.hypot(b.x - from.x, b.z - from.z);
    if (d <= ASK_WHERE_MAX_M && (!best || d < best.d)) best = { x: b.x, z: b.z, d };
  }
  return best;
}

/** Where to stop: `gap` metres short of the box on the line from the child (crates are used from 4.5 m; walking into
 *  the box itself would end against its side). Already closer than `gap` → where the child stands. */
export function approach(box: { x: number; z: number }, from: { x: number; z: number }, gap = 1.5): { x: number; z: number } {
  const dx = from.x - box.x;
  const dz = from.z - box.z;
  const d = Math.hypot(dx, dz);
  if (d <= gap) return { x: from.x, z: from.z };
  return { x: box.x + (dx / d) * gap, z: box.z + (dz / d) * gap };
}
