/**
 * G144: roomView carries loadFailed so the client can mark a kept/unloaded world.
 */
import { describe, expect, it } from 'vitest';
import { Hub, PROTOCOL } from '../server/world/hub.ts';
import { RoomSim } from '../server/world/room-sim.ts';

function memStore(): { m: Map<string, string>; get: (k: string) => Promise<string | undefined>; put: (k: string, v: string) => Promise<void>; del: (k: string) => Promise<void> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}

describe('G144 roomView.loadFailed', () => {
  it('is false for a healthy room and true after a damaged snapshot reopen', async () => {
    let clock = 9_000_000;
    let seed = 11;
    const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
    const send = (o: unknown) => h.message(JSON.stringify(o));
    const take = (t: string) => {
      const i = msgs.findIndex((m) => m.t === t);
      return i >= 0 ? (msgs.splice(i, 1)[0] as Record<string, unknown>) : null;
    };
    await send({ t: 'hello', v: PROTOCOL, name: 'Host', profile: 'adult', char: 'hero' });
    const token = (take('welcome') as { token: string }).token;
    await send({ t: 'createRoom', mode: 'family', name: 'F' });
    const room = (take('room') as { room: { code: string; loadFailed?: boolean } }).room;
    expect(room.loadFailed).toBe(false);
    const code = room.code;
    for (let t = 0; t < 400; t += 50) {
      clock += 50;
      await hub.pump();
    }
    await hub.save();
    const good = store.m.get('sim:' + code)!;
    const snap = JSON.parse(good) as { state: Record<string, unknown> };
    snap.state.resources = {};
    store.m.set('sim:' + code, JSON.stringify(snap));
    for (const k of [...store.m.keys()]) if (k.startsWith('simbak:')) store.m.delete(k);

    const hub2 = new Hub(store, { now: () => clock + 1000, random });
    await hub2.init();
    const msgs2: Record<string, unknown>[] = [];
    const h2 = hub2.accept({ send: (d) => msgs2.push(JSON.parse(d)), close: () => {} });
    await h2.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Host', profile: 'adult', char: 'hero', token }));
    const welcome = msgs2.find((m) => m.t === 'welcome');
    expect(welcome).toBeTruthy();
    await h2.message(JSON.stringify({ t: 'joinRoom', code }));
    const room2 = msgs2.find((m) => m.t === 'room') as { room: { loadFailed?: boolean; code: string } } | undefined;
    expect(room2?.room.code).toBe(code);
    expect(room2?.room.loadFailed).toBe(true);
    expect(hub2.peekSim(code)!.loadFailed).toBe(true);
    // sanity: RoomSim alone agrees
    expect(new RoomSim({ seed: 1, save: store.m.get('sim:' + code) }).loadFailed).toBe(true);
  });
});
