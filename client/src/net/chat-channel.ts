/**
 * G181: map HUD World/Party tabs onto net S1 channels (all/family).
 * Whisper stays whisper.
 */
export type HudChat = 'world' | 'party' | 'whisper';
export type NetChat = 'all' | 'family' | 'whisper';

export function toNetChat(ch: string | null | undefined): NetChat {
  if (ch === 'party' || ch === 'family') return 'family';
  if (ch === 'whisper') return 'whisper';
  return 'all'; // world / all / unknown
}

export function fromNetChat(ch: string | null | undefined): Exclude<HudChat, 'whisper'> | 'whisper' {
  if (ch === 'family' || ch === 'party') return 'party';
  if (ch === 'whisper') return 'whisper';
  return 'world';
}
