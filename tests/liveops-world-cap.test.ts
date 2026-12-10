/* ==== LIVEOPS ==== S-225f37e: the hub refuses a 6th persistent world hosted by the same player (a second phone / a cleared
   browser cannot bypass the phone's 5-world list), never deletes anything, and frees a slot once the owner deletes a world. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { Hub, PROTOCOL, type Store } from '../server/world/hub.ts';
import { MAX_HOSTED_WORLDS, hostedWorlds, worldCapError } from '../server/world/world-cap.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let clock = 9_000_000;
const rnd = (() => { let s = 4242; return (n: number) => Uint8Array.from({ length: n }, () => (s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255); })();

function client(hub: Hub) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  return {
    msgs,
    send: (o: unknown) => h.message(JSON.stringify(o)),
    take: (t: string) => { const i = msgs.findIndex((m) => m.t === t); return i >= 0 ? msgs.splice(i, 1)[0]! : null; },
    close: h.close,
  };
}
const hello = (c: ReturnType<typeof client>, name: string, o: Record<string, unknown> = {}) =>
  c.send({ t: 'hello', v: PROTOCOL, name, profile: 'adult', char: 'hero', ...o });

async function create(c: ReturnType<typeof client>, o: Record<string, unknown> = {}) {
  clock += 2_000; // past the join throttle
  c.msgs.length = 0;
  await c.send({ t: 'createRoom', mode: 'family', name: 'F', ...o });
  const room = c.take('room') as { room: { code: string } } | null;
  return room ? room.room.code : ((c.take('error') as { k: string } | null)?.k ?? 'none');
}

describe('S-225f37e: server-side world cap', () => {
  it('pure rule: only persistent worlds of this host count; temp is never capped', () => {
    const rooms = { A: { host: 'p' }, B: { host: 'p', temp: true }, C: { host: 'q' }, D: { host: 'p' } };
    expect(hostedWorlds(rooms, 'p')).toBe(2);
    expect(worldCapError(rooms, 'p', false, 2)).toBe('world_cap');
    expect(worldCapError(rooms, 'p', true, 2)).toBeNull();
    expect(worldCapError(rooms, 'q', false, 2)).toBeNull();
  });

  it('the cap equals the phone list (MAX_WORLDS) so the phone asks to replace before the server ever refuses', () => {
    const src = readFileSync('client/src/start/worlds.ts', 'utf8'); // text only: root tests never import client files
    expect(src).toMatch(new RegExp(`export const MAX_WORLDS = ${MAX_HOSTED_WORLDS};`));
  });

  it('a 6th world is refused with world_cap, nothing is deleted; temp rooms and other players are free; delete frees a slot', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random: rnd });
    await hub.init();
    const dad = client(hub);
    await hello(dad, 'Dad');
    const codes: string[] = [];
    for (let i = 0; i < MAX_HOSTED_WORLDS; i++) codes.push(await create(dad));
    for (const c of codes) expect(c).toMatch(/^[A-Z0-9]{6}$/);
    expect(await create(dad)).toBe('world_cap');
    expect(await create(dad, { mode: 'hardcore', pin: '1234' })).toBe('world_cap');
    expect((hub.stats() as { worldCapRefusals24h: number }).worldCapRefusals24h).toBe(2); // S-1271376: /health counts them
    await hub.save();
    for (const c of codes) expect((hub as unknown as { rooms: Record<string, unknown> }).rooms[c]).toBeTruthy(); // every world is still there
    expect(await create(dad, { temp: true })).toMatch(/^[A-Z0-9]{6}$/); // guest / test rooms are not worlds of the family
    const mom = client(hub);
    await hello(mom, 'Mom');
    expect(await create(mom)).toMatch(/^[A-Z0-9]{6}$/); // somebody else's cap is their own
    // the owner deletes one (confirmed) → the slot is free again
    dad.msgs.length = 0;
    await dad.send({ t: 'deleteRoom', code: codes[0], confirm: codes[0] });
    expect(dad.take('roomDeleted')).toBeTruthy();
    expect(await create(dad)).toMatch(/^[A-Z0-9]{6}$/);
    expect(await create(dad)).toBe('world_cap');
    expect((hub.stats() as { worldCapRefusals24h: number }).worldCapRefusals24h).toBe(3); // temp / other players were never refused
  });

  it('a family that already has more worlds (made before the cap) keeps all of them after a restart', async () => {
    const store = memStore();
    const a = new Hub(store, { now: () => clock, random: rnd });
    await a.init();
    const dad = client(a);
    await hello(dad, 'Dad');
    const tok = (dad.take('welcome') as { token: string }).token;
    for (let i = 0; i < MAX_HOSTED_WORLDS; i++) await create(dad);
    // simulate two legacy worlds over the cap, written before this rule
    const rooms = (a as unknown as { rooms: Record<string, { code: string; host: string }> }).rooms;
    const pid = Object.values(rooms)[0]!.host;
    for (const code of ['OLD001', 'OLD002']) rooms[code] = { ...Object.values(rooms)[0]!, code, host: pid };
    (a as unknown as { metaDirty: boolean }).metaDirty = true;
    await a.save();
    const b = new Hub(store, { now: () => clock, random: rnd });
    await b.init();
    const mine = Object.values((b as unknown as { rooms: Record<string, { host: string }> }).rooms).filter((r) => r.host === pid);
    expect(mine.length).toBe(MAX_HOSTED_WORLDS + 2);
    const back = client(b);
    await hello(back, 'Dad', { token: tok });
    expect(await create(back)).toBe('world_cap'); // still refused, nothing removed
    expect(Object.values((b as unknown as { rooms: Record<string, { host: string }> }).rooms).filter((r) => r.host === pid).length).toBe(MAX_HOSTED_WORLDS + 2);
  });

  it('a create connection (hello resume:false) is not dropped into the last room first; a plain hello still resumes', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const a = client(hub);
    await hello(a, 'Dad');
    const tok = (a.take('welcome') as { token: string }).token;
    const first = await create(a);
    a.close();
    const b = client(hub); // "New world" on the title screen: creating, not resuming
    await hello(b, 'Dad', { token: tok, resume: false });
    expect(b.take('welcome')).toBeTruthy();
    expect(b.take('room'), 'no auto-enter into the last world').toBeNull();
    const second = await create(b);
    expect(second).toMatch(/^[A-Z0-9]{6}$/);
    expect(second).not.toBe(first);
    b.close();
    const c = client(hub); // the game reconnecting: lands back in its world as before
    await hello(c, 'Dad', { token: tok });
    expect((c.take('room') as { room: { code: string } }).room.code).toBe(second);
  });
});

import { HubVitals } from '../server/world/hub-vitals.ts';
describe('S-1271376: /health counts world-cap refusals of the last 24 h', () => {
  it('counts each refusal; older than 24 h drop out; numbers only', () => {
    let wall = 5_000_000;
    const v = new HubVitals(() => 0, () => {}, () => wall);
    expect(v.stats().worldCapRefusals24h).toBe(0);
    v.capRefused(); wall += 1000; v.capRefused();
    expect(v.stats().worldCapRefusals24h).toBe(2);
    wall += 24 * 3600_000 - 500; // the first one is now older than 24 h
    expect(v.stats().worldCapRefusals24h).toBe(1);
    wall += 1000;
    expect(v.stats().worldCapRefusals24h).toBe(0);
  });
});
