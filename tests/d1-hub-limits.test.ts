import { describe, it, expect } from 'vitest';
import { Hub, MAX_MEMBERS, EMPTY_ROOM_TTL_MS, PROTOCOL, type Store } from '../server/world/hub.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let clock = 5_000_000;
const rnd = (() => { let s = 777; return (n: number) => Uint8Array.from({ length: n }, () => (s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255); })();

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

describe('D1: room limits and lifetime', () => {
  it('a room holds at most 4 players', async () => {
    expect(MAX_MEMBERS).toBe(4);
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const host = client(hub);
    await hello(host, 'Host');
    await host.send({ t: 'createRoom', mode: 'family', name: 'F' });
    const code = (host.take('room') as { room: { code: string } }).room.code;
    for (let i = 0; i < 3; i++) {
      const g = client(hub);
      await hello(g, 'G' + i);
      await g.send({ t: 'joinRoom', code });
      expect(g.take('snap')).toBeTruthy();
    }
    const fifth = client(hub);
    await hello(fifth, 'Late');
    await fifth.send({ t: 'joinRoom', code });
    expect(fifth.take('error')).toMatchObject({ k: 'room_full' });
  });

  it('an empty TEMPORARY room lives 24 h and is then deleted with its world', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random: rnd });
    await hub.init();
    const a = client(hub);
    await hello(a, 'A');
    await a.send({ t: 'createRoom', mode: 'family', name: 'F', temp: true });
    const code = (a.take('room') as { room: { code: string } }).room.code;
    await hub.save();
    expect(store.m.has('sim:' + code)).toBe(true);
    a.close();
    clock += EMPTY_ROOM_TTL_MS - 60_000;
    expect(await hub.gc()).toEqual([]);
    const back = client(hub);
    await hello(back, 'B');
    await back.send({ t: 'joinRoom', code });
    expect(back.take('snap')).toBeTruthy(); // still alive just under 24 h
    back.close();
    clock += EMPTY_ROOM_TTL_MS + 1000;
    expect(await hub.gc()).toEqual([code]);
    expect(store.m.has('sim:' + code)).toBe(false);
    const late = client(hub);
    await hello(late, 'C');
    await late.send({ t: 'joinRoom', code });
    expect(late.take('error')).toMatchObject({ k: 'no_room' });
    expect(hub.stats().rooms).toBe(0);
  });

  it('a family world is never deleted automatically, only by its host with confirmation', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random: rnd });
    await hub.init();
    const dad = client(hub);
    await hello(dad, 'Dad');
    const token = (dad.take('welcome') as { token: string }).token;
    await dad.send({ t: 'createRoom', mode: 'family', name: 'F' });
    const code = (dad.take('room') as { room: { code: string } }).room.code;
    await hub.save();
    dad.close();
    clock += EMPTY_ROOM_TTL_MS * 400; // more than a year away
    expect(await hub.gc()).toEqual([]);
    expect(store.m.has('sim:' + code)).toBe(true);
    const kid = client(hub);
    await hello(kid, 'Kid');
    await kid.send({ t: 'joinRoom', code });
    expect(kid.take('snap')).toBeTruthy();
    await kid.send({ t: 'deleteRoom', code, confirm: code });
    expect(kid.take('error')).toMatchObject({ k: 'host_only' });
    const back = client(hub);
    await hello(back, 'Dad', { token });
    await back.send({ t: 'deleteRoom', code, confirm: 'nope' });
    expect(back.take('error')).toMatchObject({ k: 'confirm_needed' });
    await back.send({ t: 'deleteRoom', code, confirm: code });
    expect(back.take('roomDeleted')).toMatchObject({ code });
    expect(store.m.has('sim:' + code)).toBe(false);
    expect(hub.stats().rooms).toBe(0);
  });

  it('a room with someone online is never deleted', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const a = client(hub);
    await hello(a, 'A');
    await a.send({ t: 'createRoom', mode: 'family', name: 'F' });
    clock += EMPTY_ROOM_TTL_MS * 3;
    expect(await hub.gc()).toEqual([]);
  });

  it('a guest of a family room can become Jacqueline; the host cannot', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const dad = client(hub);
    await hello(dad, 'Dad');
    await dad.send({ t: 'createRoom', mode: 'family', name: 'F' });
    const code = (dad.take('room') as { room: { code: string } }).room.code;
    const guest = client(hub);
    await hello(guest, 'Guest');
    await guest.send({ t: 'joinRoom', code });
    await dad.send({ t: 'claimCompanion', id: 'jacqueline' });
    expect(dad.take('error')).toMatchObject({ k: 'wrong_character' });
    await guest.send({ t: 'claimCompanion', id: 'jacqueline' });
    expect(dad.take('companionClaimed')).toBeTruthy();
    // after a reconnect with the old identity she stays Jacqueline
    const token = (guest.take('welcome') as { token: string }).token;
    guest.close();
    const again = client(hub);
    await again.send({ t: 'hello', v: PROTOCOL, name: 'Guest', profile: 'adult', char: 'hero', token });
    const room = again.take('room') as { room: { members: { name: string; char: string }[] } };
    expect(room.room.members.find((m) => m.name === 'Guest')!.char).toBe('jacqueline');
  });
});
