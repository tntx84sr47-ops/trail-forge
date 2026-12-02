import { describe, it, expect } from 'vitest';
import { Hub, type Store } from '../server/world/hub.ts';
import { createGame, type Game } from '../shared/index.ts';
import { TfClient, type SocketLike } from '../client/src/net/tf-client.ts';
import { OnlineSim } from '../client/src/net/online-sim.ts';
import { applyWireInPlace, linkReplica, reconcile, routeOf } from '../client/src/net/replica.ts';

function memStore(): Store {
  const m = new Map<string, string>();
  return { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v) };
}
let clock = 5_000_000;
const rnd = (() => {
  let s = 777;
  return (n: number) => Uint8Array.from({ length: n }, () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255);
})();
const flush = () => new Promise<void>((r) => setImmediate(r));

function hubSocket(hub: Hub): SocketLike {
  const s: SocketLike = {
    readyState: 0,
    send: (d) => void h.message(d),
    close: () => {
      s.readyState = 3;
      h.close();
    },
    onopen: null,
    onclose: null,
    onmessage: null,
    onerror: null,
  };
  const h = hub.accept({ send: (d) => queueMicrotask(() => s.onmessage?.({ data: d })), close: () => {} });
  queueMicrotask(() => {
    s.readyState = 1;
    s.onopen?.({});
  });
  return s;
}

function memStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

function makeClient(hub: Hub, name: string, profile: 'adult' | 'child' = 'adult') {
  return new TfClient({
    url: 'x',
    identity: () => ({ name, profile, char: 'hero' }),
    socketFactory: () => hubSocket(hub),
    storage: memStorage(),
    now: () => clock,
  });
}

interface Peer {
  net: TfClient;
  game: Game;
  sim: OnlineSim;
  toasts: number;
}

function attach(net: TfClient): Peer {
  const base = net.base as { seed: number; mapId: 'moontrail' | 'florida' };
  const game = createGame({ seed: base.seed, mapId: base.mapId });
  const peer: Peer = { net, game, toasts: 0, sim: null as unknown as OnlineSim };
  peer.sim = new OnlineSim(game, net, { now: () => clock, hostOnlyToast: () => peer.toasts++ });
  peer.sim.start();
  return peer;
}

async function run(hub: Hub, peers: Peer[], ms: number) {
  for (let t = 0; t < ms; t += 50) {
    clock += 50;
    await hub.pump();
    await flush();
    for (const p of peers) p.game.tick(0.05);
  }
}

async function setup() {
  const hub = new Hub(memStore(), { now: () => clock, random: rnd });
  await hub.init();
  const netA = makeClient(hub, 'Dad');
  netA.createRoom('family');
  await flush();
  await flush();
  const a = attach(netA);
  const netB = makeClient(hub, 'Kid');
  netB.joinRoom(netA.room!.code);
  await flush();
  await flush();
  const b = attach(netB);
  const sims = (hub as unknown as { sims: Map<string, { game: Game }> }).sims;
  const server = sims.get(netA.room!.code)!.game;
  return { hub, a, b, server };
}

describe('M5: replica helpers', () => {
  it('applies wire frames in place, including array deletes and whole-state replace', () => {
    const base = { a: { b: [1, 2, 3], c: 1 }, list: [{ id: 1 }, { id: 2 }] };
    applyWireInPlace(base, { from: 0, to: 0, set: [['a/b/1', 9], ['a/d', 5]], del: ['a/c', 'list/0'] });
    expect(base).toEqual({ a: { b: [1, 9, 3], d: 5 }, list: [{ id: 2 }] });
    expect(applyWireInPlace(base, { from: 0, to: 0, set: [['', { z: 1 }]], del: [] })).toEqual({ z: 1 });
  });

  it('routes commands: settings stay local, movement is predicted, world actions are server-only', () => {
    expect(routeOf('openPanel')).toBe('local');
    expect(routeOf('setQuality')).toBe('local');
    expect(routeOf('move')).toBe('both');
    expect(routeOf('walkTo')).toBe('both');
    expect(routeOf('buildSelect')).toBe('build');
    for (const c of ['action', 'craftQueue', 'eat', 'dialogOpen', 'buildPlace', 'plantFarm']) expect(routeOf(c)).toBe('server');
  });

  it('reconcile ignores < 0.5 m, eases up to 3 m and snaps beyond', () => {
    expect(reconcile({ x: 0, z: 0 }, { x: 0.3, z: 0 })).toMatchObject({ x: 0, snapped: false });
    const eased = reconcile({ x: 0, z: 0 }, { x: 2, z: 0 });
    expect(eased.x).toBeGreaterThan(0.4);
    expect(eased.x).toBeLessThan(1);
    expect(eased.snapped).toBe(false);
    expect(reconcile({ x: 0, z: 0 }, { x: 10, z: 0 })).toMatchObject({ x: 10, snapped: true });
  });

  it('links my slice when I am a guest and keeps settings local', () => {
    const g = createGame({ seed: 3 });
    g.addPlayer('kid', { profile: 'adult', char: 'jacqueline' });
    const base = JSON.parse(g.serialize()).state;
    base.slices.kid.player.position.x = 12.5;
    base.slices.kid.inventory = [{ id: 'wood', qty: 4 }];
    const live = createGame({ seed: 3 }).state as unknown as Record<string, unknown>;
    live.quality = 'low';
    linkReplica(live, base, 'kid', ['player', 'inventory', 'vitals', 'labor', 'coins', 'hotbar', 'hotbarIndex', 'activeSlot', 'craftQueue', 'toolDurability', 'panel', 'dialog', 'walkTarget']);
    expect((live.player as { position: { x: number } }).position.x).toBe(12.5);
    expect(live.inventory).toEqual([{ id: 'wood', qty: 4 }]);
    expect(live.quality).toBe('low');
    expect(live.activeId).toBe('kid');
    expect(Object.keys(live.slices as object)).toContain('p1');
    expect((live.players as Record<string, { host: boolean }>).kid.host).toBe(true);
  });
});

describe('M5: client talks protocol v2', () => {
  it('falls back to v1 when the server asks for it', async () => {
    const sent: Record<string, unknown>[] = [];
    let n = 0;
    const net = new TfClient({
      url: 'x',
      identity: () => ({ name: 'A', profile: 'adult', char: 'hero' }),
      storage: memStorage(),
      socketFactory: () => {
        n++;
        const first = n === 1;
        const s: SocketLike = {
          readyState: 0,
          send: (d) => {
            const m = JSON.parse(d);
            sent.push(m);
            if (m.t === 'hello' && first) queueMicrotask(() => s.onmessage?.({ data: JSON.stringify({ t: 'error', k: 'protocol', need: 1 }) }));
          },
          close: () => {},
          onopen: null,
          onclose: null,
          onmessage: null,
          onerror: null,
        };
        queueMicrotask(() => {
          s.readyState = 1;
          s.onopen?.({});
        });
        return s;
      },
    });
    net.createRoom('family');
    await flush();
    await flush();
    const hellos = sent.filter((m) => m.t === 'hello').map((m) => m.v);
    expect(hellos).toEqual([2, 1]);
    expect(net.version).toBe(1);
  });

  it('a guest chops, crafts and gets hungry through the server; the host sees nothing of it', async () => {
    const { hub, a, b, server } = await setup();
    const bId = b.net.playerId!;
    expect(b.game.state.activeId).toBe(bId);

    const tree = server.state.resources.find((x) => x.kind === 'tree' && x.hp > 0)!;
    const pos = server.playerView(bId)!.player.position;
    pos.x = tree.x + 1;
    pos.z = tree.z;
    pos.y = server.heightAt(pos.x, pos.z) + 1;
    await run(hub, [a, b], 600);
    b.game.drainEvents();

    const hunger0 = b.game.state.vitals.hunger;
    const qty = (p: Peer, id: string) => p.game.state.inventory.find((i) => i.id === id)?.qty ?? 0;
    const woodB0 = qty(b, 'wood');
    const woodA0 = qty(a, 'wood');
    b.game.command({ type: 'action' });
    await run(hub, [a, b], 6000);
    expect(qty(b, 'wood')).toBeGreaterThan(woodB0);
    expect(qty(a, 'wood')).toBe(woodA0);
    expect(b.sim.stats.sent).toBeGreaterThan(0);
    expect(b.game.state.vitals.hunger).toBeLessThan(hunger0);

    const planks0 = qty(b, 'plank');
    b.game.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 1 } as never);
    await run(hub, [a, b], 1000);
    expect(b.game.state.craftQueue.length).toBeGreaterThan(0);
    await run(hub, [a, b], 25000);
    expect(b.game.state.craftQueue.length).toBe(0);
    expect(qty(b, 'plank')).toBeGreaterThan(planks0);
    expect(a.game.state.craftQueue.length).toBe(0);

    const ev = b.game.drainEvents();
    expect(ev.some((e) => e.type === 'gatherHit' || e.type === 'toast' || e.type === 'craft')).toBe(true);
  }, 60000);

  it('guest movement is predicted at once and pulled towards the server; panels and settings never leave the phone', async () => {
    const { hub, a, b, server } = await setup();
    const bId = b.net.playerId!;
    await run(hub, [a, b], 400);
    const x0 = b.game.state.player.position.x;
    const z0 = b.game.state.player.position.z;
    const sent0 = b.sim.stats.sent;
    b.game.command({ type: 'openPanel', panel: 'craft' });
    b.game.command({ type: 'setQuality', q: 'low' });
    expect(b.sim.stats.sent).toBe(sent0);
    expect(b.game.state.panel).toBe('craft');
    b.game.command({ type: 'openPanel', panel: null });

    b.game.command({ type: 'move', x: 0, z: 1 });
    b.game.tick(0.1);
    b.game.tick(0.1);
    const moved = Math.hypot(b.game.state.player.position.x - x0, b.game.state.player.position.z - z0);
    expect(moved).toBeGreaterThan(0.05);
    await run(hub, [a, b], 2500);
    b.game.command({ type: 'move', x: 0, z: 0 });
    await run(hub, [a, b], 1500);
    const sp = server.playerView(bId)!.player.position;
    const lp = b.game.state.player.position;
    expect(Math.hypot(sp.x - x0, sp.z - z0)).toBeGreaterThan(2);
    expect(Math.hypot(sp.x - lp.x, sp.z - lp.z)).toBeLessThan(0.8);
    expect(b.sim.stats.sent).toBeGreaterThan(sent0);
    expect(b.sim.stats.sent - sent0).toBeLessThan(40);
  }, 60000);

  it('a guest cannot place buildings (host-only ghost), and a disconnected player sleeps and is seen offline', async () => {
    const { hub, a, b } = await setup();
    const bId = b.net.playerId!;
    expect(b.sim.isHost).toBe(false);
    expect(a.sim.isHost).toBe(true);
    const sent0 = b.sim.stats.sent;
    expect(b.game.command({ type: 'buildPlace' })).toBe(false);
    expect(b.toasts).toBe(1);
    expect(b.sim.stats.sent).toBe(sent0);

    b.net.leaveRoom();
    await run(hub, [a], 600);
    expect(a.net.room!.members.find((m) => m.id === bId)).toBeUndefined();
  }, 60000);
});
