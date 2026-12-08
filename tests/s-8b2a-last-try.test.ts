// S-8b2a252: the finish time line compares with this player's own last try on the device (client/src/combat/rematch-banner.ts).
import { describe, it, expect } from 'vitest';
import { LAST_TRY_KEY, LastTries, timeLine } from '../client/src/combat/rematch-banner.ts';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('S-8b2a252 calm time vs the last try', () => {
  it('faster than last time is cheered; slower shows the last time; the best stays; records unchanged', () => {
    expect(timeLine({ sec: 151, best: 134, record: false }, false, true, 160)).toBe('Time 2:31 — 9 s faster than last time! · best 2:14');
    expect(timeLine({ sec: 151, best: 134, record: false }, true, true, 160)).toBe('Время 2:31 — на 9 с быстрее, чем в прошлый раз! · рекорд 2:14');
    expect(timeLine({ sec: 151, best: 134, record: false }, false, true, 140)).toBe('Time 2:31 · last time 2:20 · best 2:14');
    expect(timeLine({ sec: 151, best: 134, record: false }, true, true, 151)).toBe('Время 2:31 · в прошлый раз 2:31 · рекорд 2:14');
    expect(timeLine({ sec: 100, best: 40, record: false }, false, true, 190)).toBe('Time 1:40 — 1:30 faster than last time! · best 0:40');
    expect(timeLine({ sec: 120, best: 134, record: true }, false, true, 200)).toBe('2:00 — new best! (was 2:14)');
    expect(timeLine({ sec: 151, best: 134, record: false }, true, true)).toBe('Время 2:31 · рекорд 2:14'); // no last try: as before
  });

  it('LastTries remembers per boss on this device and survives a new session; bad storage is harmless', () => {
    const store = mem();
    const a = new LastTries(store);
    expect(a.swap('boss_tinnik', 160)).toBeUndefined();
    expect(a.swap('boss_squall', 90)).toBeUndefined();
    expect(new LastTries(store).swap('boss_tinnik', 151)).toBe(160);
    expect(JSON.parse(store.m.get(LAST_TRY_KEY)!)).toEqual({ boss_tinnik: 151, boss_squall: 90 });
    store.m.set(LAST_TRY_KEY, 'not json');
    expect(new LastTries(store).swap('boss_tinnik', 140)).toBeUndefined();
    expect(new LastTries(null).swap('boss_tinnik', 140)).toBeUndefined();
  });
});
