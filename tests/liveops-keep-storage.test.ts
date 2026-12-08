/* ==== LIVEOPS ==== KEEP-1: the browser is asked to keep the game's storage (offline worlds, world list, player key). */
import { describe, it, expect } from 'vitest';
import { keepStorage, keepDecision, readKeep, KEEP_KEY, ASK_EVERY_MS } from '../client/src/keep-storage.ts';

const kv = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const sm = (persisted: boolean, answer: boolean | 'throw') => {
  const calls = { persist: 0 };
  return {
    calls,
    persisted: async () => persisted,
    persist: async () => {
      calls.persist++;
      if (answer === 'throw') throw new Error('blocked');
      return answer;
    },
  };
};

describe('KEEP-1 persistent storage', () => {
  it('decision: granted never asks; first time asks; a refusal waits a week', () => {
    expect(keepDecision(null, true, 0)).toBe('skip');
    expect(keepDecision(null, false, 0)).toBe('ask');
    expect(keepDecision({ state: 'denied', at: 1000 }, false, 1000 + ASK_EVERY_MS - 1)).toBe('skip');
    expect(keepDecision({ state: 'denied', at: 1000 }, false, 1000 + ASK_EVERY_MS)).toBe('ask');
  });

  it('asks once, records the answer, and does not nag', async () => {
    const store = kv();
    const no = sm(false, false);
    expect(await keepStorage(no, store, 10)).toBe('denied');
    expect(no.calls.persist).toBe(1);
    expect(await keepStorage(no, store, 20)).toBe('denied'); // the same week: no second ask
    expect(no.calls.persist).toBe(1);
    const yes = sm(false, true);
    expect(await keepStorage(yes, store, 10 + ASK_EVERY_MS)).toBe('granted'); // a week later it asks again
    expect(readKeep(store)).toEqual({ state: 'granted', at: 10 + ASK_EVERY_MS });
  });

  it('already persisted (e.g. the Home Screen app): granted, nothing asked', async () => {
    const store = kv();
    const s = sm(true, false);
    expect(await keepStorage(s, store, 5)).toBe('granted');
    expect(s.calls.persist).toBe(0);
  });

  it('an old browser or a throwing API never breaks the start; a broken record is ignored', async () => {
    const store = kv();
    expect(await keepStorage(undefined, store, 1)).toBe('unsupported');
    expect(await keepStorage({}, store, 1)).toBe('unsupported');
    store.m.set(KEEP_KEY, '{not json');
    expect(readKeep(store)).toBeNull();
    expect(await keepStorage(sm(false, 'throw'), store, 2)).toBe('pending');
    const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
    expect(await keepStorage(sm(false, true), full, 3)).toBe('granted'); // could not record, still fine
  });
});
