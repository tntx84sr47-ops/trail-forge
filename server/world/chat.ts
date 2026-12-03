/* S1 chat rules (spec §3): free text for everyone, channels All / Family, whispers, rate limit, basic word filter.
   Pure functions so the hub stays small and the rules are unit-tested. */
import filterData from '../../data/chat-filter.json';

export const CHAT_MAX_LEN = 200;
export const CHAT_MIN_GAP_MS = 1000;
export const CHAT_HISTORY = 60;
export const REPORTS_KEPT = 40;

export type ChatChannel = 'all' | 'family' | 'whisper';
export interface ChatMsg {
  /** Sequence number in the room, strictly increasing. */
  n: number;
  at: number;
  ch: ChatChannel;
  from: string;
  /** Whisper target. */
  to?: string;
  text: string;
  /** True when the filter masked something. */
  masked?: boolean;
}
export interface ChatReport {
  at: number;
  by: string;
  about: string;
  note: string;
  /** The last messages of the reported player, as evidence. */
  evidence: string[];
}

const LOOKALIKE: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };
const STEMS = [...filterData.stems.en, ...filterData.stems.ru];

const fold = (w: string) =>
  w
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[013457@$!]/g, (c) => LOOKALIKE[c] ?? '')
    .replace(/[^a-zа-я]/g, '');

/** Control characters out, whitespace collapsed, length capped. Returns '' when nothing is left. */
export function cleanText(raw: unknown): string {
  // eslint-disable-next-line no-control-regex
  return String(raw ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_LEN);
}

const URL_RE = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|ru|io|me|gg)\b\S*/gi;

/** Masks swear words (whole word) and links with asterisks. */
export function maskText(text: string): { text: string; masked: boolean } {
  let masked = false;
  const out = text
    .replace(URL_RE, (m) => {
      masked = true;
      return '*'.repeat(Math.min(m.length, 8));
    })
    .split(' ')
    .map((w) => {
      const f = fold(w);
      if (f.length >= 3 && STEMS.some((s) => f.includes(s))) {
        masked = true;
        return '*'.repeat(w.length);
      }
      return w;
    })
    .join(' ');
  return { text: out, masked };
}

export interface ChatViewer {
  id: string;
  guest: boolean;
}

/** Who gets to read a message: whispers only the two people, Family only non-guests, All everyone. */
export function canSee(m: ChatMsg, v: ChatViewer, senderGuest: boolean): boolean {
  if (m.ch === 'whisper') return v.id === m.from || v.id === m.to;
  if (m.ch === 'family') return !v.guest && !senderGuest;
  return true;
}

export function pushBounded<T>(list: T[], item: T, max: number): void {
  list.push(item);
  if (list.length > max) list.splice(0, list.length - max);
}
