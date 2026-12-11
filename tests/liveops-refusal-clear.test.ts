/* ==== LIVEOPS ==== S-bf177b7: the parent can wipe the refusals list of this phone (two taps). */
import { describe, expect, it } from 'vitest';
import { clearLabel, clearRefusals, readRefusals, recordRefusal, CLEAR_ARM_MS, REFUSAL_LOG_KEY } from '../client/src/net/refusal-log';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};

describe('S-bf177b7: clear the refusals list', () => {
  it('removes the stored list; a new refusal starts a fresh one', () => {
    const s = mem();
    recordRefusal('Аня', 1, s);
    recordRefusal('Миша', 2, s);
    expect(readRefusals(s)).toHaveLength(2);
    clearRefusals(s);
    expect(s.m.has(REFUSAL_LOG_KEY)).toBe(false);
    expect(readRefusals(s)).toEqual([]);
    recordRefusal('Аня', 3, s);
    expect(readRefusals(s)).toEqual([{ name: 'Аня', at: 3 }]);
  });
  it('never throws when storage refuses', () => {
    expect(() => clearRefusals({ removeItem: () => { throw new Error('private'); } })).not.toThrow();
  });
  it('labels in RU and EN; the armed one asks again; arming lasts 3 s', () => {
    expect(clearLabel(false, 'ru')).toBe('🧹 Очистить список');
    expect(clearLabel(false, 'en')).toBe('🧹 Clear the list');
    expect(clearLabel(true, 'ru')).toContain('Нажми ещё раз');
    expect(clearLabel(true, 'en')).toContain('Tap again');
    expect(CLEAR_ARM_MS).toBe(3000);
  });
});
