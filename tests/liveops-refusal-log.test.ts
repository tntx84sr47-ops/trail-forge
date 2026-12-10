/* ==== LIVEOPS ==== S-ff90c36: the parent panel keeps the «child tried to enter Hardcore» refusals of this phone. */
import { describe, expect, it } from 'vitest';
import { addRefusal, readRefusals, recordRefusal, refusalLine, REFUSAL_LOG_KEY, REFUSAL_LOG_MAX } from '../client/src/net/refusal-log';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('S-ff90c36: refusal log', () => {
  it('newest first, at most 10, names cut to 24 characters', () => {
    let l: { name: string; at: number }[] = [];
    for (let i = 0; i < 12; i++) l = addRefusal(l, { name: 'Аня' + i, at: i });
    expect(l).toHaveLength(REFUSAL_LOG_MAX);
    expect(l[0]!.name).toBe('Аня11');
    expect(addRefusal([], { name: 'x'.repeat(40), at: 1 })[0]!.name).toHaveLength(24);
  });
  it('records into storage and reads back; damaged storage reads empty', () => {
    const s = mem();
    recordRefusal('Аня', 1000, s);
    recordRefusal('Ваня', 2000, s);
    expect(readRefusals(s).map((r) => r.name)).toEqual(['Ваня', 'Аня']);
    s.m.set(REFUSAL_LOG_KEY, '{oops');
    expect(readRefusals(s)).toEqual([]);
    s.m.set(REFUSAL_LOG_KEY, JSON.stringify([{ name: 'ok', at: 1 }, { evil: true }, 'x']));
    expect(readRefusals(s)).toEqual([{ name: 'ok', at: 1 }]);
  });
  it('a line says who and when, RU / EN', () => {
    const at = new Date(2026, 11, 10, 21, 14).getTime();
    expect(refusalLine({ name: 'Аня', at }, at + 60_000, 'ru')).toBe('Аня — сегодня 21:14');
    expect(refusalLine({ name: 'Аня', at }, at + 3 * 86_400_000, 'en')).toBe('Аня — 10.12 21:14');
    expect(refusalLine({ name: '', at }, at, 'ru')).toBe('Ребёнок — сегодня 21:14');
  });
});
