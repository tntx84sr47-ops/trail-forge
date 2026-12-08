/**
 * LIVEOPS S-279a028: Hardcore rooms are adults-only. The hub already refuses a non-adult profile at every way in
 * (create, join, hello auto-enter) and validateForPlayer refuses its commands. What was missing: the host never learned
 * that a child tried. Now the room's online adult members get a calm notice; at most once per child per room every
 * NOTICE_EVERY_MS, so a phone that keeps reconnecting cannot spam the parents. The child still gets its own
 * 'hardcore_adults_only' error as before.
 */
export const NOTICE_EVERY_MS = 10 * 60_000;
/** Remembered (room, child) pairs; the oldest are dropped past this. */
export const NOTICE_SEEN_MAX = 200;

export interface ChildHardcoreNotice {
  t: 'notice';
  k: 'child_hardcore';
  name: string;
}

/** The notice for the room's adults, or null (not a refusal, or the same child was reported recently). */
export function childRefusalNotice(
  room: { code: string; mode: string },
  p: { id: string; name?: string; profile: string },
  now: number,
  seen: Map<string, number>,
): ChildHardcoreNotice | null {
  if (room.mode !== 'hardcore' || p.profile === 'adult') return null;
  const key = `${room.code}:${p.id}`;
  const last = seen.get(key);
  if (last !== undefined && now - last < NOTICE_EVERY_MS) return null;
  seen.delete(key);
  seen.set(key, now);
  while (seen.size > NOTICE_SEEN_MAX) seen.delete(seen.keys().next().value as string);
  return { t: 'notice', k: 'child_hardcore', name: (p.name ?? '').slice(0, 24) };
}
