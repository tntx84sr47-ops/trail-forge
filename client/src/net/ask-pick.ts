/**
 * LIVEOPS S-679472b (pure): which item a tap on a chip in LEAD's member list (My storage → 👪 Family → member) means, and
 * whether asking can work there at all. The chips carry the item's shown name (title); the member's own things
 * (bag, saddlebag, village boxes) are the only candidates, so a name maps back to one id.
 */
export function pickAskItem(title: string, candidates: Iterable<string>, nameOf: (id: string) => string): string | null {
  const want = title.trim();
  if (!want) return null;
  for (const id of candidates) if (nameOf(id) === want) return id;
  return null;
}

/** Asking needs an online room, a known own id, and another member. */
export function canAsk(room: unknown, me: string | null, pid: string): boolean {
  return !!room && !!me && !!pid && pid !== me;
}
