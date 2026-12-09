/* LEAD SAVE-SAFE-1 stage 2: end to end through the Hub — a new build copies the world, the owner lists and restores it. */
import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { preKey } from '../server/world/room-premigrate.ts';

function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let seed = 7;
const random = (n: number) => Uint8Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);

async function login(hub: Hub, token?: string) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d: string) => msgs.push(JSON.parse(d)), close: () => {} });
  await h.message(JSON.stringify({ t: 'hello', v: 2, name: 'Dad', profile: 'adult', char: 'hero', ...(token ? { token } : {}) }));
  return { msgs, send: (o: unknown) => h.message(JSON.stringify(o)) };
}

describe('restore a world copied before an update (SAVE-SAFE-1)', () => {
  it('host lists the copy, restores it with the code typed back; the current world is kept; others are sent out', async () => {
    const store = memStore();
    const clock = { t: 1_000_000 };
    const hub = new Hub(store, { now: () => clock.t, random });
    await hub.init();
    const a = await login(hub);
    const token = (a.msgs.find((x) => x.t === 'welcome') as { token: string }).token;
    await a.send({ t: 'createRoom', name: 'Family', mode: 'family' });
    const code = (a.msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
    await hub.pump();
    await hub.save();
    expect(store.m.get('sim:' + code)).toBeTruthy();
    // a new build opens the saved world: the hub restarts and sees a different stamp
    store.m.set(`simver:${code}`, 'old-build');
    const hub2 = new Hub(store, { now: () => clock.t, random });
    await hub2.init();
    const b = await login(hub2, token);
    await b.send({ t: 'joinRoom', code });
    expect(store.m.has(preKey(code, 0))).toBe(true);
    const copy = store.m.get(preKey(code, 0));
    store.m.set('sim:' + code, 'THE-UPDATE-BROKE-THIS');
    await b.send({ t: 'worldCopies' });
    const listed = b.msgs.filter((x) => x.t === 'worldCopies').pop() as { copies: { slot: number; from: string }[] };
    expect(listed.copies[0]).toMatchObject({ slot: 0, from: 'old-build' });
    // wrong confirmation is refused, nothing changes
    await b.send({ t: 'restoreWorld', code, slot: 0, confirm: 'NOPE' });
    expect(store.m.get('sim:' + code)).toBe('THE-UPDATE-BROKE-THIS');
    clock.t += 5000;
    await b.send({ t: 'restoreWorld', code, slot: 0, confirm: code });
    expect(store.m.get('sim:' + code)).toBe(copy);
    expect(store.m.get(`simbad:${code}:${clock.t}`)).toBe('THE-UPDATE-BROKE-THIS');
    expect(b.msgs.some((x) => x.t === 'worldRestored')).toBe(true);
    await hub2.save(); // an autosave after the restore must not write the old live world back
    expect(store.m.get('sim:' + code)).toBe(copy);
  });
  it('only the host may list or restore', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => 2_000_000, random });
    await hub.init();
    const a = await login(hub);
    await a.send({ t: 'createRoom', name: 'F', mode: 'family' });
    const code = (a.msgs.find((x) => x.t === 'room') as { room: { code: string } }).room.code;
    const g = await login(hub);
    await g.send({ t: 'joinRoom', code });
    await g.send({ t: 'restoreWorld', code, slot: 0, confirm: code });
    expect(g.msgs.some((x) => x.t === 'error' && x.k === 'host_only')).toBe(true);
  });
});
