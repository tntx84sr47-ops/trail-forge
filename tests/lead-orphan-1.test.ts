/* LEAD ORPHAN-1: which hosted worlds look unused — pure helpers + the hello list through the Hub. */
import { describe, it, expect } from 'vitest';
import { playedFromSnapshot, looksUnused, nextPlayed, fillPlayed, UNUSED_MINUTES } from '../server/world/world-usage.ts';
import { hostedList } from '../server/world/world-cap.ts';
import { parseHosted, usageOf, applyHosted } from '../client/src/hosted-worlds.ts';
import { Hub, type Store } from '../server/world/hub.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let seed = 11;
const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);

describe('unused-world hint (ORPHAN-1)', () => {
  it('reads played minutes from a snapshot and survives garbage', () => {
    expect(playedFromSnapshot(JSON.stringify({ state: { simTime: 725 } }))).toBe(12);
    expect(playedFromSnapshot('{not json')).toBeUndefined();
    expect(playedFromSnapshot(undefined)).toBeUndefined();
    expect(playedFromSnapshot(JSON.stringify({ state: { simTime: -5 } }))).toBeUndefined();
  });
  it('looks unused only when little was played AND at most one person joined; unknown is never called unused', () => {
    expect(looksUnused(3, 1)).toBe(true);
    expect(looksUnused(UNUSED_MINUTES, 1)).toBe(false);
    expect(looksUnused(3, 2)).toBe(false);
    expect(looksUnused(undefined, 1)).toBe(false);
  });
  it('only writes when a whole minute more was played', () => {
    expect(nextPlayed(undefined, 30)).toBe(0);
    expect(nextPlayed(4, 4 * 60 + 59)).toBeUndefined();
    expect(nextPlayed(4, 5 * 60)).toBe(5);
    expect(nextPlayed(4, NaN)).toBeUndefined();
  });
  it('fillPlayed measures old rooms once and leaves temp and measured rooms alone', async () => {
    const rooms = { A: { code: 'A' }, B: { code: 'B', played: 7 }, C: { code: 'C', temp: true }, D: { code: 'D' } };
    const snaps: Record<string, string> = { A: JSON.stringify({ state: { simTime: 120 } }), B: '', C: JSON.stringify({ state: { simTime: 9999 } }) };
    expect(await fillPlayed(rooms as never, async (c) => snaps[c])).toBe(true);
    expect(rooms.A).toMatchObject({ played: 2 });
    expect(rooms.B.played).toBe(7);
    expect((rooms.C as { played?: number }).played).toBeUndefined();
    expect((rooms.D as { played?: number }).played).toBeUndefined(); // no snapshot: stays unknown
  });
  it('the hosted list carries played and people, and omits played when unknown', () => {
    const rooms = {
      X: { code: 'X', name: 'a', host: 'p', created: 2, members: ['p'], played: 3 },
      Y: { code: 'Y', name: 'b', host: 'p', created: 1, members: ['p', 'q'] },
    };
    const l = hostedList(rooms as never, 'p', () => 1);
    expect(l[0]).toMatchObject({ code: 'X', played: 3, members: 1 });
    expect('played' in l[1]!).toBe(false);
    expect(l[1]!.members).toBe(2);
  });
  it('through the Hub: a saved world reports its minutes in the next hello, and init measures old rooms', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => 1_000_000, random });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
    await h.message(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' }));
    const token = (msgs.find((x) => x.t === 'welcome') as { token: string }).token;
    await h.message(JSON.stringify({ t: 'createRoom', name: 'Family', mode: 'family' }));
    const code = (msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
    await hub.pump();
    await hub.save();
    // a new server process: the room has no `played` yet in its roster -> init measures it from the snapshot
    const meta = JSON.parse(store.m.get('meta')!);
    delete meta.rooms[code].played;
    store.m.set('meta', JSON.stringify(meta));
    const hub2 = new Hub(store, { now: () => 1_000_000, random });
    await hub2.init();
    const msgs2: Record<string, unknown>[] = [];
    const h2 = hub2.accept({ send: (d: string) => msgs2.push(JSON.parse(d)), close: () => {} });
    await h2.message(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero', token }));
    const w = msgs2.find((x) => x.t === 'welcome') as { hosted: { code: string; played?: number; members: number }[] };
    const mine = w.hosted.find((x) => x.code === code)!;
    expect(mine.members).toBe(1);
    expect(typeof mine.played).toBe('number');
  });
  it('phone: parseHosted keeps played/people, junk numbers fall back, applyHosted remembers them for the lists', () => {
    const l = parseHosted([
      { code: 'AAAAAA', name: 'a', map: 'moontrail', worldV: 2, seed: 1, played: 4, members: 1 },
      { code: 'BBBBBB', name: 'b', map: 'moontrail', worldV: 2, seed: 2, played: 'x', members: 0 },
    ]);
    expect(l[0]).toMatchObject({ played: 4, members: 1 });
    expect(l[1]!.played).toBeUndefined();
    expect(l[1]!.members).toBe(1);
    const m = new Map<string, string>();
    applyHosted({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as never, l);
    expect(usageOf('AAAAAA')).toEqual({ played: 4, members: 1 });
    expect(usageOf('BBBBBB')).toEqual({ members: 1 });
  });
});
