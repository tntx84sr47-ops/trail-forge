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

/**
 * LIVEOPS S-679472b: «ask to bring it». In My storage → 👪 Family a parent sees a child's things; a tap on one asks her to
 * bring it — her phone shows «Папа просит: Топор». The hub only relays between online members of the same room, checks
 * the item id's shape (the receiving client names it in its own language), and lets one sender ask once per
 * ASK_MIN_GAP_MS. The sender always gets an answer: sent / offline / slow / bad.
 */
export const ASK_MIN_GAP_MS = 6_000;
const ITEM_ID = /^[a-z][a-z0-9_]{0,39}$/;

export type AskReply = 'ask_sent' | 'ask_offline' | 'ask_slow' | 'ask_bad';
export interface AskNotice { t: 'notice'; k: 'ask_bring' | AskReply; name: string; item: string }

export function askBring(
  room: { members: string[] } | null,
  from: { id: string; name?: string },
  to: { id: string; name?: string; online: boolean } | null,
  item: unknown,
  now: number,
  last: Map<string, number>,
): { relay: AskNotice | null; reply: AskNotice } {
  const it = typeof item === 'string' && ITEM_ID.test(item) ? item : '';
  const toName = (to?.name ?? '').slice(0, 24);
  const reply = (k: AskReply): { relay: null; reply: AskNotice } => ({ relay: null, reply: { t: 'notice', k, name: toName, item: it } });
  if (!room || !to || !it || to.id === from.id || !room.members.includes(to.id) || !room.members.includes(from.id)) return reply('ask_bad');
  if (now - (last.get(from.id) ?? -Infinity) < ASK_MIN_GAP_MS) return reply('ask_slow');
  if (!to.online) return reply('ask_offline');
  last.set(from.id, now);
  if (last.size > NOTICE_SEEN_MAX) last.delete(last.keys().next().value as string);
  return { relay: { t: 'notice', k: 'ask_bring', name: (from.name ?? '').slice(0, 24), item: it }, reply: { t: 'notice', k: 'ask_sent', name: toName, item: it } };
}
