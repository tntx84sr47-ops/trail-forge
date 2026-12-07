import { describe, it, expect } from 'vitest';
import { Hub, PROTOCOL, type Store } from '../server/world/hub.ts';

// LEAD G5: the hello carries the device kind (age decides it); the room list shows it for the safe badge.
// `profile` (adult / child) stays the only thing the rules read.
function memStore(): Store { const m = new Map<string, string>(); return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) }; }
let clock = 11_000_000;
const rnd = (() => { let s = 99; return (n: number) => Uint8Array.from({ length: n }, () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255); })();
function client(hub: Hub) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  return { send: (o: unknown) => h.message(JSON.stringify(o)), last: (t: string) => [...msgs].reverse().find((m) => m.t === t) ?? null };
}
type Room = { room: { code: string; members: { name: string; profile: string; kind?: string }[] } };

describe('G5 member kind', () => {
  const room = async (guests: [string, string, unknown][]) => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const dad = client(hub);
    await dad.send({ t: 'hello', v: PROTOCOL, name: 'Dad', profile: 'adult', kind: 'adult', char: 'hero' });
    await dad.send({ t: 'createRoom', mode: 'family', name: 'F' });
    const code = (dad.last('room') as Room).room.code;
    for (const [name, profile, kind] of guests) {
      const c = client(hub);
      await c.send({ t: 'hello', v: PROTOCOL, name, profile, kind, char: 'hero' });
      await c.send({ t: 'joinRoom', code });
    }
    const members = (dad.last('room') as Room).room.members;
    return (n: string) => members.find((m) => m.name === n)!;
  };
  it('toddler and child show their kind; an adult has none', async () => {
    const by = await room([['Kid', 'child', 'child'], ['Tot', 'child', 'toddler']]);
    expect(by('Kid')).toMatchObject({ profile: 'child', kind: 'child' });
    expect(by('Tot')).toMatchObject({ profile: 'child', kind: 'toddler' });
    expect(by('Dad').kind).toBeUndefined();
  });
  it('a junk kind and a stale child label on an adult rule profile are ignored', async () => {
    const by = await room([['Odd', 'child', 'wizard'], ['Liar', 'adult', 'child']]);
    expect(by('Odd').kind).toBeUndefined();
    expect(by('Liar')).toMatchObject({ profile: 'adult' });
    expect(by('Liar').kind).toBeUndefined();
  });
});
