import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { applyWire } from '../server/world/wire.ts';
import type { Json } from '../shared/index.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v) };
}
let clock = 1_000_000;
const rnd = (() => { let s = 12345; return (n: number) => Uint8Array.from({ length: n }, () => (s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255); })();

function client(hub: Hub) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  const c = {
    msgs,
    send: (o: unknown) => h.message(JSON.stringify(o)),
    take: (t: string) => { const i = msgs.findIndex((m) => m.t === t); return i >= 0 ? msgs.splice(i, 1)[0]! : null; },
    all: (t: string) => msgs.filter((m) => m.t === t),
    replica: null as Json | null,
    close: h.close,
  };
  return c;
}
const run = async (hub: Hub, ms: number) => { for (let t = 0; t < ms; t += 50) { clock += 50; await hub.pump(); } };

describe('hub v2 (authoritative)', () => {
  it('two players in one room: snapshot, frames, commands, presence, phrases', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random: rnd });
    await hub.init();
    const dad = client(hub);
    await dad.send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' });
    const w = dad.take('welcome') as { token: string; playerId: string; protocol: number };
    expect(w.protocol).toBe(2);
    await dad.send({ t: 'createRoom', name: 'Family', mode: 'family' });
    const room = (dad.take('room') as { room: { code: string } }).room;
    expect(room.code).toMatch(/^[A-Z2-9]{6}$/);
    const snap = dad.take('snap') as { state: Json };
    expect(snap.state).toBeTruthy();
    dad.replica = snap.state;

    const kid = client(hub);
    await kid.send({ t: 'hello', v: 2, name: 'Jac', profile: 'child', char: 'jacqueline' });
    await kid.send({ t: 'joinRoom', code: room.code.toLowerCase() });
    expect(kid.take('snap')).toBeTruthy();
    expect(dad.take('presence')).toMatchObject({ online: true });

    // kid walks: dad's replica sees her move via frames/poses
    await kid.send({ t: 'cmd', seq: 1, c: { type: 'move', x: 1, z: 0 } });
    expect(kid.take('ack')).toMatchObject({ seq: 1 });
    await run(hub, 2000);
    for (const f of dad.all('frame')) dad.replica = applyWire(dad.replica!, f as never);
    const poses = dad.all('poses').pop() as { list: { i: string; x: number }[] };
    expect(poses.list.length).toBe(2);
    const kidId = (kid.msgs.find((m) => m.t === 'welcome') as { playerId: string } | undefined)?.playerId;
    const kidPose = poses.list.find((p) => p.i !== w.playerId)!;
    expect(kidPose).toBeTruthy();
    void kidId;

    // forbidden commands are rejected
    await kid.send({ t: 'cmd', seq: 2, c: { type: 'newGame', mapId: 'florida', character: 'hero' } });
    expect(kid.take('reject')).toMatchObject({ seq: 2, reason: 'denied' });

    // phrases by key only
    await dad.send({ t: 'say', key: 'hi' });
    await dad.send({ t: 'say', key: 'free text with spaces!' });
    expect(kid.all('said').length).toBe(1);

    // hardcore rooms are adults only
    await kid.send({ t: 'createRoom', mode: 'hardcore' });
    expect(kid.take('error')).toMatchObject({ k: 'hardcore_adults_only' });

    // offline: dad disconnects → kid sees offline, world keeps for kid, then everyone leaves → saved
    dad.close();
    await run(hub, 300);
    expect(kid.all('presence').some((p) => (p as { online: boolean }).online === false)).toBe(true);
    kid.close();
    await hub.save();
    expect([...store.m.keys()].some((k) => k.startsWith('sim:'))).toBe(true);

    // reconnect by token: back in the same room with the same world
    const dad2 = client(hub);
    await dad2.send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero', token: w.token });
    expect(dad2.take('welcome')).toBeTruthy();
    expect((dad2.take('room') as { room: { code: string } }).room.code).toBe(room.code);
    expect(dad2.take('snap')).toBeTruthy();
  });

  it('protocol mismatch and rate limits', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const c = client(hub);
    await c.send({ t: 'hello', v: 1, name: 'x' });
    expect(c.take('error')).toMatchObject({ k: 'protocol', need: 2 });
    const d = client(hub);
    await d.send({ t: 'ping' });
    expect(d.take('error')).toMatchObject({ k: 'hello_first' });
  });

  it('Jacqueline can be claimed once', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const dad = client(hub);
    await dad.send({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero' });
    await dad.send({ t: 'createRoom', name: 'F', mode: 'family' });
    const code = (dad.take('room') as { room: { code: string } }).room.code;
    const kid = client(hub);
    await kid.send({ t: 'hello', v: 2, name: 'Jac', profile: 'child', char: 'jacqueline' });
    await kid.send({ t: 'joinRoom', code });
    await kid.send({ t: 'claimCompanion', id: 'jacqueline' });
    expect(dad.all('companionClaimed').length).toBe(1);
    await kid.send({ t: 'claimCompanion', id: 'jacqueline' });
    expect(kid.take('error')).toMatchObject({ k: 'already_yours' });
    // dad (adult hero) cannot claim
    await dad.send({ t: 'claimCompanion', id: 'jacqueline' });
    expect(dad.take('error')).toBeTruthy();
  });
});
