/* B1 stage 2b C3 — combat over the network: the room server owns mobs and bosses, offline members cannot be hurt,
   the combat section goes out compact, and a client replica still gets what it draws. */
import { describe, it, expect, afterEach, beforeEach } from 'vitest'; // LIVEOPS: beforeEach (Nightly order fix)
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire, combatWire } from '../server/world/wire.ts';
import { ensureCombat, playersOf, spawnMob } from '../shared/combat/mobs.ts';
import { spawnBoss } from '../shared/combat/bosses.ts';
import { V1_PROVIDER, setSpawnProvider, spawnProvider } from '../shared/combat/spawn-provider.ts';
import type { Json } from '../shared/index.ts';

function room() {
  const r = new RoomSim({ seed: 7 });
  expect(r.join('ann', { profile: 'adult', char: 'hero' })).toBe(true);
  expect(r.join('kid', { profile: 'child', char: 'jacqueline' })).toBe(true);
  r.game.state.familyMode = false; // Hardcore: a hit would take health
  r.game.state.parental.hardcoreUnlocked = !r.game.state.familyMode; // K7: Hardcore = Family off + unlock
  r.game.state.timeOfDay = 0.5;
  return r;
}
const envOf = (r: RoomSim) => ({ events: [] as never[], heightAt: () => 0 });
const view = (r: RoomSim, id: string) => r.game.playerView(id)!;
/** Put a hungry wolf right in front of a member, already charging at them. */
function wolfAt(r: RoomSim, id: string) {
  const p = view(r, id).player.position;
  const m = spawnMob(r.game.state, 'touched_wolf', p.x + 1.2, p.z, envOf(r))!;
  m.mode = 'approach';
  m.target = id;
  return m;
}

beforeEach(() => setSpawnProvider(null)); // ==== LIVEOPS ==== Nightly 2934327613: create-game installs the world-2 provider at import; afterEach reset it only after the FIRST test, so a shuffled order that ran C3 first saw 'v2'
afterEach(() => {
  RoomSim.compactCombat = true;
  setSpawnProvider(null);
});

describe('B1 C3: offline members are invulnerable', () => {
  it('a member who left is not seen, not chased and not hit; an online one is', () => {
    const r = room();
    r.leave('kid');
    const kid0 = view(r, 'kid').vitals.hp;
    const w = wolfAt(r, 'kid');
    for (let i = 0; i < 40; i++) r.advance(0.25);
    expect(view(r, 'kid').vitals.hp).toBe(kid0);
    expect(w.target === 'kid').toBe(false);
    expect(playersOf(r.game.state).map((p) => p.id)).toEqual(['ann']);
    // Control: the same wolf on an online member does land its hits.
    const ann0 = view(r, 'ann').vitals.hp;
    wolfAt(r, 'ann');
    for (let i = 0; i < 40; i++) r.advance(0.25);
    expect(view(r, 'ann').vitals.hp).toBeLessThan(ann0);
  });

  it('the host who left (still the active slot on the server) is invulnerable too', () => {
    const r = room();
    expect(r.game.state.activeId).toBe('ann');
    r.leave('ann');
    expect(playersOf(r.game.state).map((p) => p.id)).toEqual(['kid']);
    const ann0 = view(r, 'ann').vitals.hp;
    wolfAt(r, 'ann');
    for (let i = 0; i < 40; i++) r.advance(0.25);
    expect(view(r, 'ann').vitals.hp).toBe(ann0);
  });

  it('a seed room nobody has joined yet has no target at all', () => {
    const r = new RoomSim({ seed: 3 });
    expect(playersOf(r.game.state)).toEqual([]);
  });
});

describe('B1 C3: compact combat on the wire', () => {
  function busy(r: RoomSim) {
    const st = r.game.state;
    const p = view(r, 'ann').player.position;
    ensureCombat(st);
    for (let i = 0; i < 6; i++) spawnMob(st, i % 2 ? 'touched_boar' : 'touched_wolf', p.x + 8 + i * 3, p.z + (i % 3) * 4, envOf(r));
    spawnBoss(st, 'boss_thorn_queen', p.x + 20, p.z - 10, envOf(r));
  }
  function traffic(compact: boolean) {
    RoomSim.compactCombat = compact;
    const r = room();
    r.game.state.familyMode = true;
    r.game.state.parental.hardcoreUnlocked = !r.game.state.familyMode; // K7: Hardcore = Family off + unlock
    busy(r);
    let rep = r.addViewer('ann').state;
    r.addViewer('kid');
    let bytes = JSON.stringify((rep as { [k: string]: Json }).combat).length;
    for (let k = 0; k < 40; k++) {
      r.advance(0.25);
      for (const id of ['ann', 'kid']) {
        const w = r.frame(id);
        if (!w) continue;
        // Only the combat part of each frame: the rest of the world is unchanged by this stage.
        for (const [path, v] of w.set) if (path.startsWith('combat')) bytes += path.length + JSON.stringify(v).length + 4;
        for (const path of w.del) if (path.startsWith('combat')) bytes += path.length + 3;
        if (id === 'ann') rep = applyWire(rep, w);
      }
    }
    return { r, bytes, rep: rep as { [k: string]: Json } };
  }

  it('sends far fewer bytes than the full combat state, and the replica still draws the fight', () => {
    const full = traffic(false);
    const slim = traffic(true);
    console.log('B1 C3 combat bytes (2 viewers, 10 s, 6 mobs + 1 boss): full', full.bytes, 'compact', slim.bytes);
    expect(slim.bytes).toBeLessThan(full.bytes * 0.6);
    const c = slim.rep.combat as { mobs: { [k: string]: Json }[]; bosses: { [k: string]: Json }[] };
    const srv = slim.r.game.state.combat!;
    expect(c.mobs.map((m) => m.uid)).toEqual(srv.mobs.map((m) => m.uid));
    const me = view(slim.r, 'ann').player.position;
    for (const m of c.mobs) {
      expect(m).not.toHaveProperty('t');
      expect(m).not.toHaveProperty('aim');
      const s = srv.mobs.find((x) => x.uid === m.uid)!;
      expect(m.mode).toBe(s.mode);
      if (Math.hypot(s.x - me.x, s.z - me.z) < 45) expect(Math.abs((m.x as number) - s.x)).toBeLessThan(0.06);
    }
    const b = c.bosses[0]!;
    expect(b.id).toBe('boss_thorn_queen');
    expect(Array.isArray((b.m as { [k: string]: Json }).mush)).toBe(true); // stations reach the client
    expect(slim.rep.combat).not.toHaveProperty('rng');
  });

  it('combatWire keeps stolen loot, bars and stations and drops server bookkeeping', () => {
    const out = combatWire({
      rng: 5,
      seq: 9,
      swing: { a: 0.3 },
      mobs: [{ uid: 1, id: 'touched_raven', mode: 'flee', x: 1.234, y: 0, z: 2.26, yaw: 0.04, bar: 10.6, barMax: 30, t: 0.7, home: { x: 0, z: 0 }, k: { loot: 'berries', n: 3 } }],
      bosses: [{ uid: 2, id: 'boss_tinnik', mode: 'idle', phase: 1, x: 0, y: 0, z: 0, yaw: 0, bar: 99.6, barMax: 200, t: 3, aim: null, home: { x: 1, z: 2 }, m: { stuck: 2, held: 1, mush: [1] } }],
      rest: { ann: 3 },
      tired: { ann: 12.7 },
    }) as { [k: string]: Json };
    expect(out).toEqual({
      mobs: [{ uid: 1, id: 'touched_raven', mode: 'flee', x: 1.2, y: 0, z: 2.3, yaw: 0, bar: 11, barMax: 30, k: { loot: 'berries' } }],
      bosses: [{ uid: 2, id: 'boss_tinnik', mode: 'idle', phase: 1, x: 0, y: 0, z: 0, yaw: 0, bar: 100, barMax: 200, home: { x: 1, z: 2 }, m: { held: 1, mush: [1] } }],
      rest: { ann: 3 },
      tired: { ann: 13 },
    });
  });
});

describe('B1 C3: one connection point for spawn positions', () => {
  it('a v2 provider replaces zones, arenas and nests without touching the sim', () => {
    expect(spawnProvider()).toBe(V1_PROVIDER);
    setSpawnProvider({ name: 'v2-test', zones: () => [], arenas: () => [], nests: () => [] });
    expect(spawnProvider().name).toBe('v2-test');
    const r = room();
    for (let i = 0; i < 20; i++) r.advance(0.5);
    expect(r.game.state.combat?.bosses ?? []).toEqual([]);
    setSpawnProvider(null);
    expect(spawnProvider()).toBe(V1_PROVIDER);
  });
});

describe('B1 C3: client smoothing of server poses', () => {
  it('eases toward the server pose, wraps yaw the short way, snaps on teleports', async () => {
    const { Smoother, SNAP_DIST } = await import('../client/src/combat/smooth.ts');
    const s = new Smoother();
    expect(s.follow(1, { x: 0, y: 0, z: 0, yaw: 3.1 }, 0.016)).toEqual({ x: 0, y: 0, z: 0, yaw: 3.1 });
    const p = s.follow(1, { x: 1, y: 0, z: 0, yaw: -3.1 }, 0.05);
    expect(p.x).toBeGreaterThan(0.1); // C-B4: drawn a quarter sample interval behind (tests/b1-smooth.test.ts)
    expect(p.x).toBeLessThan(1);
    expect(Math.abs(p.yaw)).toBeGreaterThan(3.09); // through pi, not through zero
    for (let i = 0; i < 30; i++) s.follow(1, { x: 1, y: 0, z: 0, yaw: -3.1 }, 0.05);
    expect(s.follow(1, { x: 1, y: 0, z: 0, yaw: -3.1 }, 0.05).x).toBeCloseTo(1, 3);
    expect(s.follow(1, { x: 1 + SNAP_DIST + 1, y: 0, z: 0, yaw: 0 }, 0.05).x).toBe(1 + SNAP_DIST + 1);
    s.keep(new Set());
    expect(s.follow(1, { x: 50, y: 0, z: 0, yaw: 0 }, 0.05).x).toBe(50);
  });
});
