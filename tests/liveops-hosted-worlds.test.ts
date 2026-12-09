/* ==== LIVEOPS ==== S-017ac69: the welcome lists the worlds this player hosts; a phone adds the ones it lost to «My worlds». */
import { describe, it, expect } from 'vitest';
import { Hub, PROTOCOL, roomSeed, type Store } from '../server/world/hub.ts';
import { hostedList, HOSTED_LIST_MAX } from '../server/world/world-cap.ts';
import { applyHosted, mergeHosted, parseHosted } from '../client/src/hosted-worlds.ts';
import { loadWorlds, saveWorlds, WORLDS_KEY, type KnownWorld } from '../client/src/start/worlds.ts';
import { TfClient, type SocketLike } from '../client/src/net/tf-client.ts';

function memStore(): Store {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
const kv = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('S-017ac69 hosted worlds in welcome', () => {
  it('server: only this host, only persistent worlds, newest first, capped', () => {
    const rooms: Parameters<typeof hostedList>[0] = {};
    for (let i = 0; i < 14; i++) rooms['R' + i + 'AAAA'] = { code: 'R' + i + 'AAAA', name: 'W' + i, host: 'p', created: i, worldV: i % 2 ? 2 : 1 };
    rooms.TEMP01 = { code: 'TEMP01', name: 't', host: 'p', created: 99, temp: true };
    rooms.OTHER1 = { code: 'OTHER1', name: 'o', host: 'q', created: 100 };
    const l = hostedList(rooms, 'p', (c) => c.length);
    expect(l).toHaveLength(HOSTED_LIST_MAX);
    expect(l[0]!.code).toBe('R13AAAA');
    expect(l.some((w) => w.code === 'TEMP01' || w.code === 'OTHER1')).toBe(false);
    expect(l[0]).toEqual({ code: 'R13AAAA', name: 'W13', map: 'moontrail', worldV: 2, seed: 7, members: 1 }); // LEAD ORPHAN-1: people count
  });

  it('phone: adds the missing hosted worlds as its own at the end, keeps everything it had, ignores junk', () => {
    const have: KnownWorld[] = [
      { code: 'JOINED', name: 'Aunt', mapId: 'moontrail', worldV: 2, seed: 1, mine: false, last: 50 },
      { code: 'OLDONE', name: 'Old', mapId: 'moontrail', worldV: 1, seed: 2, last: 40 }, // host unknown before
    ];
    const hosted = parseHosted([
      { code: 'OLDONE', name: 'Old', map: 'moontrail', worldV: 1, seed: 2 },
      { code: 'NEW001', name: 'Camp', map: 'florida', worldV: 2, seed: 3 },
      { code: 'bad code', seed: 1 },
      null,
      { code: 'NOSEED' },
    ]);
    expect(hosted.map((h) => h.code)).toEqual(['OLDONE', 'NEW001']);
    const { list, added } = mergeHosted(have, hosted);
    expect(added).toBe(1);
    expect(list.map((w) => w.code)).toEqual(['JOINED', 'OLDONE', 'NEW001']);
    expect(list[0]!.mine).toBe(false); // a joined world stays joined
    expect(list[1]!.mine).toBe(true); // the server says we host it
    expect(list[2]).toMatchObject({ mine: true, last: 0, mapId: 'florida', worldV: 2 });
    expect(parseHosted('nope')).toEqual([]);
  });

  it('a real hub: the same player key on a wiped phone gets its worlds back in «My worlds»; other players see none', async () => {
    let clock = 1_000_000;
    const hub = new Hub(memStore(), { now: () => clock });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const a = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
    await a.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero' }));
    const token = (msgs.find((m) => m.t === 'welcome') as { token: string }).token;
    const codes: string[] = [];
    for (const temp of [false, false, true]) {
      clock += 2_000;
      msgs.length = 0;
      await a.message(JSON.stringify({ t: 'createRoom', mode: 'family', name: temp ? 'Guest' : 'Camp', ...(temp ? { temp: true } : { worldV: 2 }) }));
      codes.push((msgs.find((m) => m.t === 'room') as { room: { code: string } }).room.code);
    }
    a.close();
    // the wiped phone: same key, empty list
    const phone = kv();
    const b = hub.accept({ send: (d) => { const m = JSON.parse(d); if (m.t === 'welcome') applyHosted(phone, m.hosted); }, close: () => {} });
    await b.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', char: 'hero', token, resume: false }));
    const back = loadWorlds(phone);
    expect(back.map((w) => w.code).sort()).toEqual([codes[0], codes[1]].sort()); // the guest room is not a family world
    expect(back.every((w) => w.mine === true && w.worldV === 2 && w.seed === roomSeed(w.code))).toBe(true);
    // someone else gets nothing
    const other = kv();
    const c = hub.accept({ send: (d) => { const m = JSON.parse(d); if (m.t === 'welcome') applyHosted(other, m.hosted); }, close: () => {} });
    await c.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Mom', profile: 'adult', char: 'hero' }));
    expect(other.m.has(WORLDS_KEY)).toBe(false);
    // and a phone that still has its list keeps its order
    saveWorlds(phone, [...back].reverse());
    const order = loadWorlds(phone).map((w) => w.code);
    expect(applyHosted(phone, [{ code: codes[0], name: 'Camp', map: 'moontrail', worldV: 2, seed: roomSeed(codes[0]!) }])).toBe(0);
    expect(loadWorlds(phone).map((w) => w.code)).toEqual(order);
  });

  it('client hello: a create/join or a delete connection says resume:false; the game reconnect does not; the welcome merges hosted', () => {
    const sent: Record<string, unknown>[][] = [];
    const store = kv();
    const mk = (resume?: boolean) => {
      const out: Record<string, unknown>[] = [];
      sent.push(out);
      let sock: SocketLike & { recv: (m: unknown) => void } = null!;
      const c = new TfClient({
        url: 'ws://x/tf-ws',
        identity: () => ({ name: 'Papa', profile: 'adult', char: 'hero' }),
        socketFactory: () => {
          sock = { readyState: 0, onopen: null, onclose: null, onmessage: null, onerror: null, send: (d: string) => void out.push(JSON.parse(d)), close() {}, recv(m: unknown) { sock.onmessage?.({ data: JSON.stringify(m) } as never); } } as unknown as typeof sock;
          return sock;
        },
        storage: store,
        setTimer: () => 0,
        clearTimer: () => {},
        ...(resume === undefined ? {} : { resume }),
      });
      return { c, open: () => { (sock as { readyState: number }).readyState = 1; sock.onopen?.({} as never); }, recv: (m: unknown) => sock.recv(m) };
    };
    const game = mk();
    game.c.connect();
    game.open();
    expect(sent[0]![0]).toMatchObject({ t: 'hello' });
    expect(sent[0]![0]!.resume).toBeUndefined(); // the game comes back to its world
    const del = mk(false);
    del.c.connect();
    del.open();
    expect(sent[1]![0]!.resume).toBe(false); // a delete connection stays out of every room
    const create = mk();
    create.c.createRoom('family', { name: 'Camp' });
    create.open();
    expect(sent[2]![0]!.resume).toBe(false);
    create.recv({ t: 'welcome', token: 'tok', playerId: 'p1', protocol: 2, hosted: [{ code: 'CAMP01', name: 'Camp', map: 'moontrail', worldV: 2, seed: 9 }] });
    expect(loadWorlds(store).map((w) => w.code)).toEqual(['CAMP01']);
  });

  it('a «New world» connection with a stored last world sends ONLY createRoom (no G180 re-join → no join_slow → no 2nd orphan world)', () => {
    const out: Record<string, unknown>[] = [];
    let sock: { readyState: number; onopen: ((e: unknown) => void) | null; onmessage: ((e: { data: string }) => void) | null } = null!;
    const store = kv();
    store.setItem('tf_room', 'ABCDEF');
    const mk = (resume?: boolean) =>
      new TfClient({
        url: 'ws://x/tf-ws',
        identity: () => ({ name: 'Papa', profile: 'adult', char: 'hero' }),
        socketFactory: () => (sock = { readyState: 0, onopen: null, onclose: null, onmessage: null, onerror: null, send: (d: string) => void out.push(JSON.parse(d)), close() {} } as never),
        storage: store,
        setTimer: () => 0,
        clearTimer: () => {},
        ...(resume === undefined ? {} : { resume }),
      });
    const welcome = () => {
      sock.readyState = 1;
      sock.onopen?.({});
      sock.onmessage?.({ data: JSON.stringify({ t: 'welcome', token: 't', playerId: 'p', protocol: 2 }) });
    };
    const create = mk();
    create.createRoom('family', { name: 'Camp' });
    welcome();
    expect(out.map((m) => m.t)).toEqual(['hello', 'createRoom']);
    out.length = 0;
    mk(false).connect(); // the delete connection
    welcome();
    expect(out.map((m) => m.t)).toEqual(['hello']);
    out.length = 0;
    mk().connect(); // the game coming back offline → online still re-joins its world (G180)
    welcome();
    expect(out.map((m) => `${m.t}${m.code ? ':' + m.code : ''}`)).toEqual(['hello', 'joinRoom:ABCDEF']);
  });
});
