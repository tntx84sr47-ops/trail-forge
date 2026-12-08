import { describe, it, expect } from 'vitest';
import { animalLod } from '../shared/world/animal-lod.ts';
import { SpatialGrid } from '../shared/spatial.ts';
import { interestView, WORLD_INTEREST, type InterestPolicy } from '../shared/world/interest.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire, roundWire } from '../server/world/wire.ts';
import { createGame } from '../shared/create-game.ts';
import type { Json } from '../shared/index.ts';

type Obj = { [k: string]: Json };
const mulberry = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('W9 SpatialGrid', () => {
  it('query equals brute force for random points, radii and cell sizes (including exactly-on-radius points)', () => {
    const rnd = mulberry(9);
    for (const cell of [4, 17, 64]) {
      const g = new SpatialGrid<{ x: number; z: number; id: number }>(cell);
      const items = Array.from({ length: 600 }, (_, id) => ({ x: (rnd() - 0.5) * 2000, z: (rnd() - 0.5) * 2000, id }));
      items.forEach((it) => g.insert(it));
      items.push({ x: 30, z: 40, id: 9999 }); // exactly 50 from the origin
      g.insert(items[items.length - 1]!);
      for (let q = 0; q < 60; q++) {
        const x = q === 0 ? 0 : (rnd() - 0.5) * 2000;
        const z = q === 0 ? 0 : (rnd() - 0.5) * 2000;
        const r = q === 0 ? 50 : rnd() * 300;
        const got = g.within(x, z, r).map((i) => i.id).sort((a, b) => a - b);
        const want = items.filter((i) => (i.x - x) ** 2 + (i.z - z) ** 2 <= r * r).map((i) => i.id).sort((a, b) => a - b);
        expect(got).toEqual(want);
      }
    }
  });

  it('move, remove, nearest, clear; size stays right', () => {
    const g = new SpatialGrid<{ x: number; z: number; k: string }>(10);
    const a = { x: 1, z: 1, k: 'a' };
    const b = { x: 25, z: 0, k: 'b' };
    g.insert(a);
    g.insert(b);
    g.insert(a); // re-insert does not duplicate
    expect(g.size).toBe(2);
    expect(g.nearest(20, 0, 50)?.k).toBe('b');
    expect(g.nearest(20, 0, 50, (i) => i.k === 'a')?.k).toBe('a');
    a.x = 200;
    g.move(a);
    expect(g.within(0, 0, 30).map((i) => i.k)).toEqual(['b']);
    expect(g.within(200, 1, 5).map((i) => i.k)).toEqual(['a']);
    expect(g.remove(b)).toBe(true);
    expect(g.remove(b)).toBe(false);
    expect(g.size).toBe(1);
    g.clear();
    expect(g.size).toBe(0);
    expect(g.within(200, 0, 50)).toEqual([]);
  });
});

const P: InterestPolicy = { ...WORLD_INTEREST };
const animal = (id: string, x: number, z: number, extra: Obj = {}): Obj => ({ id, kind: 'deer', x, y: 0, z, yaw: 0, anim: 'walk', ...extra });

describe('W9 interestView — policy', () => {
  const me = { x: 0, z: 0 };
  it('first frame: everything', () => {
    const cur = { animals: [animal('a', 500, 0)], villages: [] as Json[] };
    expect(interestView(cur, null, me, 0)).toBe(cur);
  });

  it('spawn / despawn / reorder go out at once', () => {
    const base = { animals: [animal('a', 500, 0), animal('b', 600, 0)] };
    const spawned = { animals: [...base.animals, animal('c', 700, 0)] };
    expect(interestView(spawned, base, me, 1).animals).toEqual(spawned.animals);
    const reordered = { animals: [animal('b', 601, 0), animal('a', 501, 0)] };
    expect(interestView(reordered, base, me, 1).animals).toEqual(reordered.animals);
  });

  it('a far animal keeps its old value until its own stagger frame, then is refreshed', () => {
    const base = { animals: [animal('a', 500, 0)] };
    const cur = { animals: [animal('a', 503, 0)] };
    const sent: number[] = [];
    for (let n = 1; n <= P.farEvery; n++) if ((interestView(cur, base, me, n).animals as Obj[])[0]!.x === 503) sent.push(n);
    expect(sent).toEqual([P.farEvery]);
  });

  it('the nearest animals within `visible` are live every frame; the next ones every midEvery frames', () => {
    // 20 animals in a line 10..200 m: the 8 nearest within 90 m (10..80) live, 90 m only on its mid frames
    const base = { animals: Array.from({ length: 20 }, (_, i) => animal(`a${i}`, 10 + i * 10, 0)) };
    const cur = { animals: base.animals.map((a) => ({ ...a, z: 2 })) }; // everyone stepped 2 m (outside the deadband)
    for (let n = 1; n <= 6; n++) {
      const v = interestView(cur, base, me, n).animals as Obj[];
      for (let i = 0; i < 8; i++) expect(v[i]!.z, `n${n} a${i}`).toBe(2);
      expect(v[8]!.z).toBe((n + 8) % P.midEvery === 0 ? 2 : 0);
      for (let i = 9; i < 20; i++) expect(v[i]!.z, `n${n} a${i}`).toBe((n + i) % P.farEvery === 0 ? 2 : 0);
    }
  });

  it('border: walking out, the last near value is sent (the nearer of old and new place decides) — no stall inside', () => {
    // 10 animals near the viewer so the rank radius is small; 'w' walks from 9 m to 11 m past the 9th nearest
    const crowd = Array.from({ length: 9 }, (_, i) => animal(`c${i}`, 2 + i * 0.5, 0));
    const base = { animals: [...crowd, animal('w', 0, 6)] };
    const cur = { animals: [...crowd, animal('w', 0, 30)] };
    const v = interestView(cur, base, me, 1).animals as Obj[];
    // its old place was inside the live set → the new value goes out
    expect(v[9]!.z).toBe(30);
  });

  it('a pose change inside the deadband is not sent in the mid band; any other field change is', () => {
    const base = { animals: Array.from({ length: 10 }, (_, i) => animal(`a${i}`, 10 + i * 5, 0)) };
    const small = { animals: base.animals.map((a, i) => (i === 8 ? { ...a, x: (a.x as number) + 0.2 } : a)) };
    const anim = { animals: base.animals.map((a, i) => (i === 8 ? { ...a, anim: 'flee' } : a)) };
    let frame = 1;
    while ((frame + 8) % P.midEvery !== 0) frame++;
    expect((interestView(small, base, me, frame).animals as Obj[])[8]!.x).toBe(base.animals[8]!.x);
    expect((interestView(anim, base, me, frame).animals as Obj[])[8]!.anim).toBe('flee');
  });

  it('mobs: a mode change goes out at once even far away; slow sections only every slowEvery frames', () => {
    const mob = (x: number, mode: string): Obj => ({ uid: 7, kind: 'touched_wolf', x, z: 0, mode });
    const base = { combat: { mobs: [mob(400, 'idle')] }, timeOfDay: 0.5 };
    const cur = { combat: { mobs: [mob(401, 'alert')] }, timeOfDay: 0.51 };
    const v1 = interestView(cur, base, me, 3);
    expect(((v1.combat as Obj).mobs as Obj[])[0]!.mode).toBe('alert');
    expect(v1.timeOfDay).toBe(0.5);
    expect(interestView(cur, base, me, P.slowEvery).timeOfDay).toBe(0.51);
  });
});

describe('W9 a 3-player v2 room: fewer bytes, drawn entities exact, no dupes', () => {
  const IDS = ['ann', 'kid', 'max'];
  async function run(policy: 'aoi' | 'w9', spread: boolean, seconds: number) {
    const r = new RoomSim({ seed: 11 });
    RoomSim.legacyAoi = policy === 'aoi'; // ==== COMBAT ==== W7: room-sim now uses W9 for every room; the AOI baseline is a test flag
    (r as unknown as { game: unknown }).game = createGame({ seed: 11, worldV: 2 } as never); // RoomSim has no worldV yet (hook requested)
    IDS.forEach((id, i) => r.join(id, { profile: i === 1 ? 'child' : 'adult', char: i === 1 ? 'jacqueline' : 'hero' }));
    if (policy === 'w9') {
      // the requested room-sim hook, applied from outside for the measurement
      (r as unknown as { viewFor: unknown }).viewFor = function (this: { viewers: Map<string, { n: number }>; game: RoomSim['game'] }, id: string, cur: Obj, base: Obj | null) {
        const me = this.game.playerView(id)?.player.position ?? { x: 0, z: 0 };
        return interestView(cur, base, me, this.viewers.get(id)?.n ?? 0);
      };
    }
    const reps: Record<string, Json> = {};
    for (const id of IDS) reps[id] = r.addViewer(id).state;
    let bytes = 0;
    let stale = 0;
    let dupes = 0;
    for (let k = 0; k < seconds * 4; k++) {
      IDS.forEach((id, i) => {
        const a = spread ? i * 2.1 : k * 0.4 + i * 2;
        r.command(id, { type: 'move', x: Math.sin(a), z: Math.cos(a) });
      });
      r.advance(0.25);
      if (k % 40 === 39) await new Promise<void>((res) => setImmediate(res));
      for (const id of IDS) {
        const w = r.frame(id);
        if (w) {
          bytes += JSON.stringify(w).length;
          reps[id] = applyWire(reps[id]!, w);
        }
      }
      if (k % 7 === 3) {
        const cur = roundWire(JSON.parse(r.game.serialize()).state as Json) as Obj;
        for (const id of IDS) {
          const me = r.game.playerView(id)!.player.position;
          const rep = reps[id] as Obj;
          for (const [key, kk] of [['animals', 4], ['npcs', 3]] as const) {
            const srv = cur[key] as Obj[];
            const mine = rep[key] as Obj[];
            if (mine.length !== srv.length || mine.some((e, i) => e.id !== srv[i]!.id)) dupes++;
            const drawn = srv
              .map((e, i) => ({ e, i, d: Math.hypot((e.x as number) - me.x, (e.z as number) - me.z) }))
              .filter((x) => x.d < (key === 'animals' ? 90 : 80))
              .sort((a, b) => a.d - b.d)
              .slice(0, kk);
            for (const { e, i } of drawn) if (JSON.stringify(mine[i]) !== JSON.stringify(e)) stale++;
          }
        }
      }
    }
    return { bps: bytes / seconds / IDS.length, stale, dupes };
  }

  it('players together and spread out: ≥ 35 % fewer bytes than the 50 m AOI, every drawn animal/villager exact, lists identical', async () => {
    // W30: the interest policy is compared with the animal LOD off (far animals that rest send no deltas under either
    // policy, which shrinks the AOI baseline); the next test checks the LOD itself only lowers the bytes
    animalLod.on = false;
    try {
    for (const spread of [false, true]) {
      const aoi = await run('aoi', spread, 30);
      const w9 = await run('w9', spread, 30);
      const saved = 1 - w9.bps / aoi.bps;
      console.log(`W9 ${spread ? 'spread' : 'together'}: AOI ${Math.round(aoi.bps)} B/s (drawn stale ${aoi.stale}) → W9 ${Math.round(w9.bps)} B/s (drawn stale ${w9.stale}), ${(saved * 100).toFixed(0)} % less`);
      expect(saved).toBeGreaterThan(0.35);
      expect(w9.stale).toBe(0);
      expect(w9.dupes).toBe(0);
    }
    } finally {
      animalLod.on = true;
    }
  }, 180_000);

  it('W30: the animal LOD only lowers the W9 bytes, drawn animals stay exact', async () => {
    animalLod.on = false;
    const off = await run('w9', true, 20);
    animalLod.on = true;
    const on = await run('w9', true, 20);
    console.log(`W30 animal LOD: W9 ${Math.round(off.bps)} → ${Math.round(on.bps)} B/s`);
    expect(on.bps).toBeLessThan(off.bps);
    expect(on.stale).toBe(0);
    expect(on.dupes).toBe(0);
  }, 120_000);
});
