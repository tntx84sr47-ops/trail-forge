import { describe, it, expect, vi } from 'vitest';
import { ROOM_CODE_RE, normalizeCode, TfClient } from '../client/src/net/tf-client.ts';
import { Hub, PROTOCOL } from '../server/world/hub.ts';
import { RoomSim } from '../server/world/room-sim.ts';

function memStore() {
  const m = new Map<string, string>();
  return {
    m,
    get: async (k: string) => m.get(k),
    put: async (k: string, v: string) => void m.set(k, v),
    del: async (k: string) => void m.delete(k),
  };
}

describe('G176 join path hardening', () => {
  it('rejects incomplete codes before dialing', () => {
    expect(ROOM_CODE_RE.test(normalizeCode('ab'))).toBe(false);
    expect(ROOM_CODE_RE.test(normalizeCode('AB2CD3'))).toBe(true);
    const events: string[] = [];
    const net = new TfClient({
      url: 'ws://test/tf-ws',
      identity: () => ({ name: 'T', profile: 'adult', char: 'hero' }),
      storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      socketFactory: () =>
        ({
          readyState: 3,
          send: () => {},
          close: () => {},
          onopen: null,
          onclose: null,
          onmessage: null,
          onerror: null,
        }) as never,
    });
    net.on((e) => {
      if (e.k === 'error') events.push(e.code);
    });
    net.joinRoom('!!');
    expect(net.lastError).toBe('bad_code');
    expect(net.joiningCode).toBeNull();
    expect(events).toContain('bad_code');
  });

  it('rolls back roster seat when sim.join fails (no ghost member)', async () => {
    let clock = 1_000_000;
    let seed = 3;
    const random = (n: number) =>
      Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random });
    await hub.init();
    const msgs: Record<string, unknown>[] = [];
    const host = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
    const send = (o: unknown) => host.message(JSON.stringify(o));
    const take = (t: string) => {
      const i = msgs.findIndex((m) => m.t === t);
      return i >= 0 ? (msgs.splice(i, 1)[0] as Record<string, unknown>) : null;
    };
    await send({ t: 'hello', v: PROTOCOL, name: 'Host', profile: 'adult', char: 'hero' });
    take('welcome');
    await send({ t: 'createRoom', mode: 'family', name: 'F' });
    const roomMsg = take('room') as { room: { code: string; members: { id: string }[] } };
    const code = roomMsg.room.code;
    const before = roomMsg.room.members.length;

    const joinSpy = vi.spyOn(RoomSim.prototype, 'join').mockReturnValueOnce(false);
    const msgs2: Record<string, unknown>[] = [];
    const guest = hub.accept({ send: (d) => msgs2.push(JSON.parse(d)), close: () => {} });
    await guest.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Guest', profile: 'adult', char: 'hero' }));
    await guest.message(JSON.stringify({ t: 'joinRoom', code }));
    joinSpy.mockRestore();
    expect(msgs2.some((m) => m.t === 'error' && (m as { k?: string }).k === 'join_failed')).toBe(true);

    // Ghost seat would permanently fill MAX_MEMBERS — a real join must still succeed
    const msgs3: Record<string, unknown>[] = [];
    const okGuest = hub.accept({ send: (d) => msgs3.push(JSON.parse(d)), close: () => {} });
    await okGuest.message(JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Ok', profile: 'adult', char: 'hero' }));
    await okGuest.message(JSON.stringify({ t: 'joinRoom', code }));
    const okRoom = msgs3.find((m) => m.t === 'room') as { room: { members: { id: string }[] } } | undefined;
    expect(okRoom).toBeTruthy();
    expect(okRoom!.room.members.length).toBe(before + 1);
    expect(msgs3.some((m) => m.t === 'error' && (m as { k?: string }).k === 'room_full')).toBe(false);
  });
});
