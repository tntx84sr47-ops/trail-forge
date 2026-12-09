/* ==== LEAD ==== S-0519d4d: orphan worlds — decided by orphan-worlds.ts, removed only by the host after a re-check. */
import { describe, it, expect } from 'vitest';
import { Hub, PROTOCOL, type Store } from '../server/world/hub.ts';
import { isOrphan, untouchedSnapshot, ORPHAN_MIN_AGE_MS } from '../server/world/orphan-worlds.ts';

const room = (o: Partial<Parameters<typeof isOrphan>[0]> = {}) => ({ code: 'AAAAAA', name: 'W', host: 'p', members: ['p'], created: 0, ...o });
const OLD = ORPHAN_MIN_AGE_MS + 1;

describe('orphan rule', () => {
  it('only a fresh-looking, host-only, offline, old-enough, untouched world', () => {
    expect(isOrphan(room(), 'p', undefined, 0, OLD)).toBe(true);
    expect(isOrphan(room(), 'p', undefined, 0, OLD - 5)).toBe(false); // too young
    expect(isOrphan(room(), 'p', undefined, 1, OLD)).toBe(false); // someone inside
    expect(isOrphan(room({ members: ['p', 'q'] }), 'p', undefined, 0, OLD)).toBe(false); // another member joined once
    expect(isOrphan(room({ temp: true }), 'p', undefined, 0, OLD)).toBe(false);
    expect(isOrphan(room(), 'q', undefined, 0, OLD)).toBe(false); // not the host
  });
  it('snapshot: little play and no player builds is untouched; everything doubtful is kept', () => {
    const code = (state: object) => JSON.stringify({ state });
    expect(untouchedSnapshot(code({ simTime: 5, builds: [{ native: true }] }))).toBe(true);
    expect(untouchedSnapshot(code({ simTime: 5000, builds: [] }))).toBe(false);
    expect(untouchedSnapshot(code({ simTime: 5, builds: [{ native: true, owner: 'p' }] }))).toBe(false);
    expect(untouchedSnapshot(code({ simTime: 5, builds: [{ id: 'wall' }] }))).toBe(false);
    expect(untouchedSnapshot('{broken')).toBe(false);
    expect(untouchedSnapshot(undefined)).toBe(true);
  });
});

function memStore(): Store {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}

describe('real hub round trip', () => {
  it('scan lists the untouched worlds; clean removes only those, re-checked, and only for the host', async () => {
    let clock = 1_000_000;
    const hub = new Hub(memStore(), { now: () => clock });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const a = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
    await a.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero' }));
    const token = (msgs.find((m) => m.t === 'welcome') as { token: string }).token;
    const codes: string[] = [];
    for (const name of ['Played', 'Empty1', 'Empty2']) {
      clock += 2_000;
      msgs.length = 0;
      await a.message(JSON.stringify({ t: 'createRoom', mode: 'family', name, worldV: 2 }));
      codes.push((msgs.find((m) => m.t === 'room') as { room: { code: string } }).room.code);
    }
    // "Played" gets real time on the clock and a player-built piece
    const sim = hub.peekSim(codes[0]!);
    // peekSim is only live in this process; mark the world as played through its state
    sim!.game.state.simTime = 9999;
    (hub as unknown as { dirty: Set<string> }).dirty.add(codes[0]!);
    await hub.save();
    a.close();
    clock += ORPHAN_MIN_AGE_MS + 1_000;

    const out: Record<string, unknown>[] = [];
    const b = hub.accept({ send: (d) => out.push(JSON.parse(d)), close: () => {} });
    await b.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero', token, resume: false }));
    out.length = 0;
    await b.message(JSON.stringify({ t: 'orphanScan' }));
    const scan = out.find((m) => m.t === 'orphans') as { list: { code: string }[] };
    expect(scan.list.map((l) => l.code).sort()).toEqual([codes[1], codes[2]].sort());

    // asking for the played world by code does nothing to it
    out.length = 0;
    await b.message(JSON.stringify({ t: 'orphanClean', codes: [codes[0], codes[1]] }));
    expect((out.find((m) => m.t === 'orphansCleaned') as { removed: string[] }).removed).toEqual([codes[1]]);

    // someone else can neither see nor remove them
    const o2: Record<string, unknown>[] = [];
    const m = hub.accept({ send: (d) => o2.push(JSON.parse(d)), close: () => {} });
    await m.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Mom', profile: 'adult', char: 'hero' }));
    o2.length = 0;
    await m.message(JSON.stringify({ t: 'orphanScan' }));
    expect((o2.find((x) => x.t === 'orphans') as { list: unknown[] }).list).toEqual([]);
    await m.message(JSON.stringify({ t: 'orphanClean', codes: [codes[2]] }));
    expect((o2.find((x) => x.t === 'orphansCleaned') as { removed: string[] }).removed).toEqual([]);

    out.length = 0;
    await b.message(JSON.stringify({ t: 'orphanScan' }));
    expect((out.find((x) => x.t === 'orphans') as { list: { code: string }[] }).list.map((l) => l.code)).toEqual([codes[2]]);
  });
});
