import { describe, it, expect } from 'vitest';
import { Hub, PROTOCOL, type Store } from '../server/world/hub.ts';

// LEAD J1 (start screen "Bring a companion?"): createRoom {companion:false} builds a solo world; an old client that
// sends nothing keeps the companion, and a world that was saved keeps its own flag after a restart.
function memStore(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), del: async (k) => void m.delete(k) };
}
let clock = 9_000_000;
const rnd = (() => {
  let s = 777;
  return (n: number) => Uint8Array.from({ length: n }, () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
})();
function client(hub: Hub) {
  const msgs: Record<string, unknown>[] = [];
  const h = hub.accept({ send: (d) => msgs.push(JSON.parse(d)), close: () => {} });
  return {
    send: (o: unknown) => h.message(JSON.stringify(o)),
    take: (t: string) => {
      const i = msgs.findIndex((m) => m.t === t);
      return i >= 0 ? msgs.splice(i, 1)[0]! : null;
    },
  };
}
async function room(hub: Hub, extra: Record<string, unknown>) {
  const c = client(hub);
  await c.send({ t: 'hello', v: PROTOCOL, name: 'Host', profile: 'adult', char: 'hero' });
  await c.send({ t: 'createRoom', mode: 'family', name: 'F', ...extra });
  return (c.take('room') as { room: { code: string } }).room.code;
}

describe('LEAD J1: rooms without the AI companion', () => {
  it('companion:false → she is absent; nothing sent → she stays (old clients unchanged)', async () => {
    const hub = new Hub(memStore(), { now: () => clock, random: rnd });
    await hub.init();
    const solo = await room(hub, { companion: false });
    const old = await room(hub, {});
    const junk = await room(hub, { companion: 'no' });
    expect(hub.peekSim(solo)!.game.state.companions.jacqueline.present).toBe(false);
    expect(hub.peekSim(old)!.game.state.companions.jacqueline.present).not.toBe(false);
    expect(hub.peekSim(junk)!.game.state.companions.jacqueline.present).not.toBe(false);
  });
  it('a solo room brought her back stays that way after a save and a hub restart (the saved flag wins)', async () => {
    const store = memStore();
    const hub = new Hub(store, { now: () => clock, random: rnd });
    await hub.init();
    const code = await room(hub, { companion: false });
    hub.peekSim(code)!.game.command({ type: 'setCompanion', present: true });
    await hub.save();
    const hub2 = new Hub(store, { now: () => clock, random: rnd });
    await hub2.init();
    const c = client(hub2);
    await c.send({ t: 'hello', v: PROTOCOL, name: 'Host', profile: 'adult', char: 'hero' });
    await c.send({ t: 'joinRoom', code });
    expect(hub2.peekSim(code)!.game.state.companions.jacqueline.present).not.toBe(false);
  });
});
