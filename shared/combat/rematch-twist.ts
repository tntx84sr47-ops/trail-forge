/**
 * CQ4-7 replayability — boss rematch twists and the arena best time (QA CQ4 «replayability»).
 *
 * A rematch (every finish after the first) brings one twist, chosen deterministically from the boss and the finish
 * number, so the next meeting is not the same fight again and a reload never rerolls it:
 * - swift    — wind-ups ×0.85 and recovery ×0.8 (the telegraph floors — Family ≥ 1.2 s, Hardcore ≥ 0.6 s — never move);
 * - restless — walks ×1.2 and the quiet after a phase change is halved;
 * - stubborn — its stagger (net, lasso, hammer poise break) lasts ×0.6: shorter openings.
 * Twists change timing only — never damage, never what a Family hit does (tiredness, no health), never rewards: the first
 * finish (story trophy) has no twist, and rematch pay stays ITEMS' table (shared/loot.ts).
 *
 * Best time: each arena keeps its fastest finish (spawn → calmed/defeated, combat clock seconds), saved with the arena
 * record. A finish emits a `boss` event `time` with `sec`, the previous `best` and `record` so phones can say
 * «2:14 — new best!» / «2:31 · best 2:14».
 */
import type { BossState } from './bosses.ts';

export type TwistId = 'swift' | 'restless' | 'stubborn';
export const TWISTS: readonly TwistId[] = ['swift', 'restless', 'stubborn'];

export const TWIST = {
  swift: { tele: 0.85, recover: 0.8 },
  restless: { walk: 1.2, phase: 0.5 },
  stubborn: { stagger: 0.6 },
} as const;

/** Small stable hash of the boss id (FNV-1a), so bosses do not all start on the same twist. */
function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The twist of the meeting after `wins` finishes (0 = the first meeting: none). Cycles through all three. */
export function twistFor(bossId: string, wins: number): TwistId | null {
  const w = Math.floor(wins);
  if (!(w >= 1)) return null;
  return TWISTS[(hashId(bossId) + w - 1) % TWISTS.length]!;
}

type Twisted = Pick<BossState, 'tw'>;
export const teleMul = (b: Twisted): number => (b.tw === 'swift' ? TWIST.swift.tele : 1);
export const recoverMul = (b: Twisted): number => (b.tw === 'swift' ? TWIST.swift.recover : 1);
export const walkMul = (b: Twisted): number => (b.tw === 'restless' ? TWIST.restless.walk : 1);
export const phaseMul = (b: Twisted): number => (b.tw === 'restless' ? TWIST.restless.phase : 1);
export const staggerMul = (b: Twisted): number => (b.tw === 'stubborn' ? TWIST.stubborn.stagger : 1);

/** Record a finish time; returns the event fields (`record` true when it beat the old best or there was none). */
export function noteFinish(rec: { best?: number }, sec: number): { sec: number; best?: number; record: boolean } {
  const s = Math.max(0, Math.round(sec));
  const prev = rec.best;
  const record = prev === undefined || s < prev;
  if (record) rec.best = s;
  return { sec: s, ...(prev !== undefined ? { best: prev } : {}), record };
}

/** «2:14» */
export const clockText = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
