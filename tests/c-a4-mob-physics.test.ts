// C-A4: mob / boss capsules on WORLD's Jolt world in the room server (shared/combat/mob-physics.ts).
import { describe, it, expect } from 'vitest';
import { createGame, type GameState } from '../shared/index.ts';
import { MobPhysics, PHYS_BUDGET, SLEEP_AFTER } from '../shared/combat/mob-physics.ts';
import { ensureCombat, type MobState } from '../shared/combat/mobs.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { preloadRoomPhys } from '../shared/physics/room-phys.ts';

const DT = 0.05;

function world() {
  const g = createGame({ seed: 3 });
  const st = g.state;
  st.resources = [];
  st.villages = [];
  ensureCombat(st).mobs = [];
  const p = st.player.position;
  return { g, st, p };
}

function mob(st: GameState, uid: string, x: number, z: number, h: (x: number, z: number) => number): MobState {
  const m = { uid, id: 'wolf', x, y: h(x, z), z, yaw: 0, mode: 'approach', t: 0, bar: 10, barMax: 10, target: null, home: { x, z } } as unknown as MobState;
  ensureCombat(st).mobs.push(m);
  return m;
}

/** One rules step stand-in: the rules move the mob by (vx, vz)·dt; physics then corrects it. */
function stepRules(phys: MobPhysics, st: GameState, h: (x: number, z: number) => number, moves: [MobState, number, number][]) {
  phys.mark(st);
  for (const [m, vx, vz] of moves) {
    m.x += vx * DT;
    m.z += vz * DT;
    m.y = h(m.x, m.z);
  }
  phys.apply(st, DT, h);
}

describe('C-A4 mob physics', () => {
  it('a wolf running straight at a tree trunk is stopped outside it and slides past, never through', async () => {
    const { g, st, p } = world();
    const tx = p.x + 10;
    const tz = p.z;
    st.resources.push({ id: 't1', kind: 'tree', x: tx, y: g.heightAt(tx, tz), z: tz, hp: 5, maxHp: 5, respawn: 0 } as never);
    const w = mob(st, 'm1', tx - 5, tz + 0.15, g.heightAt);
    const phys = await MobPhysics.create();
    let minD = Infinity;
    let corrected = 0;
    for (let i = 0; i < 60; i++) {
      stepRules(phys, st, g.heightAt, [[w, 5, 0]]);
      minD = Math.min(minD, Math.hypot(w.x - tx, w.z - tz));
      corrected += phys.stats.corrected;
    }
    expect(minD).toBeGreaterThan(0.35 + 0.4 - 0.08); // trunk radius + capsule radius (small skin)
    expect(w.x).toBeGreaterThan(tx); // slid round the trunk and kept going
    expect(corrected).toBeGreaterThan(0); // the trunk actually bent the path
    expect(w.y).toBeCloseTo(g.heightAt(w.x, w.z), 6); // drawn on the rules' ground
    phys.dispose();
  });

  it('without an obstacle the rules motion is kept (within 2 cm per step on open ground)', async () => {
    const { g, st, p } = world();
    const w = mob(st, 'm1', p.x + 3, p.z + 3, g.heightAt);
    const phys = await MobPhysics.create();
    for (let i = 0; i < 20; i++) {
      const x0 = w.x;
      stepRules(phys, st, g.heightAt, [[w, 3, 0]]);
      if (i > 2) expect(Math.abs(w.x - x0 - 3 * DT)).toBeLessThan(0.02);
    }
    phys.dispose();
  });

  it('a still creature sleeps after SLEEP_AFTER s (no body) and wakes when the rules move it again', async () => {
    const { g, st, p } = world();
    const w = mob(st, 'm1', p.x + 4, p.z, g.heightAt);
    const phys = await MobPhysics.create();
    stepRules(phys, st, g.heightAt, [[w, 2, 0]]);
    stepRules(phys, st, g.heightAt, [[w, 2, 0]]);
    expect(phys.stats.bodies).toBe(1);
    for (let t = 0; t <= SLEEP_AFTER + 0.2; t += DT) stepRules(phys, st, g.heightAt, []);
    expect(phys.stats.bodies).toBe(0);
    expect(phys.stats.asleep).toBe(1);
    stepRules(phys, st, g.heightAt, [[w, 2, 0]]);
    expect(phys.stats.bodies).toBe(1);
    phys.dispose();
  });

  it('a jump (respawn / leash snap) is a teleport, not a sweep through whatever lies between', async () => {
    const { g, st, p } = world();
    const tx = p.x + 8;
    st.resources.push({ id: 't1', kind: 'tree', x: tx, y: g.heightAt(tx, p.z), z: p.z, hp: 5, maxHp: 5, respawn: 0 } as never);
    const w = mob(st, 'm1', tx - 4, p.z, g.heightAt);
    const phys = await MobPhysics.create();
    stepRules(phys, st, g.heightAt, [[w, 2, 0]]);
    phys.mark(st);
    w.x = tx + 4; // the rules put it on the far side
    phys.apply(st, DT, g.heightAt);
    expect(w.x).toBe(tx + 4);
    phys.dispose();
  });

  it(`budget: ${PHYS_BUDGET} bodies at most, nearest to a player first; a step of 200 running mobs stays cheap`, async () => {
    const { g, st, p } = world();
    const ms: MobState[] = [];
    for (let i = 0; i < 200; i++) ms.push(mob(st, `m${String(i).padStart(3, '0')}`, p.x + 4 + (i % 20) * 2.5, p.z - 25 + Math.floor(i / 20) * 5, g.heightAt));
    const phys = await MobPhysics.create();
    const t0 = performance.now();
    const N = 20;
    for (let k = 0; k < N; k++) stepRules(phys, st, g.heightAt, ms.map((m) => [m, 1.5, 0.5] as [MobState, number, number]));
    const ms1 = (performance.now() - t0) / N;
    console.log(`C-A4: 200 running mobs, ${phys.stats.bodies} bodies, ${ms1.toFixed(2)} ms per step (incl. first heightfield)`);
    expect(phys.stats.bodies).toBeLessThanOrEqual(PHYS_BUDGET);
    expect(phys.stats.bodies).toBeGreaterThan(100);
    // the nearest mob is a body, the farthest is not
    const d = (m: MobState) => Math.hypot(m.x - p.x, m.z - p.z);
    const sorted = [...ms].sort((a, b) => d(a) - d(b));
    expect(phys['bodies'].has(sorted[0]!.uid)).toBe(true);
    expect(phys['bodies'].has(sorted[199]!.uid)).toBe(false);
    expect(ms1).toBeLessThan(40);
    phys.dispose();
  });

  it('RoomSim: mob physics off by default; on loads async, runs the room, disposes', async () => {
    const off = new RoomSim({ seed: 2 });
    await off.mobPhysReady;
    expect(off.mobPhys).toBeNull();
    const sim = new RoomSim({ seed: 2, hardcore: true, mobPhys: true });
    await sim.mobPhysReady;
    expect(sim.mobPhys).not.toBeNull();
    expect(sim.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
    for (let i = 0; i < 100; i++) sim.advance(0.05);
    for (const m of ensureCombat(sim.game.state).mobs) {
      expect(Number.isFinite(m.x) && Number.isFinite(m.z)).toBe(true);
    }
    expect(sim.mobPhys!.stats.windowMoves).toBeGreaterThanOrEqual(1);
    sim.dispose();
    expect(sim.mobPhys).toBeNull();
    for (let i = 0; i < 10; i++) sim.advance(0.05); // rules keep running without physics
  });

  it('a recorded Hardcore room with mob physics (Jolt preloaded) replays bit-identically', async () => {
    await preloadRoomPhys();
    const sim = new RoomSim({ seed: 5, hardcore: true, mobPhys: true, record: true, clock0: 1_000_000 });
    expect(sim.mobPhys).not.toBeNull(); // live from tick 0
    sim.join('dad', { profile: 'adult', char: 'hero' });
    sim.command('dad', { type: 'move', x: 0.6, z: 1 });
    for (let i = 0; i < 160; i++) sim.advance(0.05);
    const r = RoomSim.replay(sim.log!);
    expect(r.checked).toBeGreaterThan(3);
    expect(r.ok).toBe(true);
    sim.dispose();
  });

  it('if Jolt fails mid-step (WASM heap full), mob physics switches itself off and the rules keep moving the mob', async () => {
    const { g, st, p } = world();
    const w = mob(st, 'm1', p.x + 4, p.z, g.heightAt);
    const phys = await MobPhysics.create();
    stepRules(phys, st, g.heightAt, [[w, 2, 0]]);
    (phys as unknown as { world: { moveCharacter: () => never } }).world.moveCharacter = () => {
      throw new Error('Aborted(OOM)');
    };
    const x0 = w.x;
    expect(() => stepRules(phys, st, g.heightAt, [[w, 2, 0]])).not.toThrow();
    expect(phys.broken).toBe(true);
    stepRules(phys, st, g.heightAt, [[w, 2, 0]]);
    expect(w.x).toBeGreaterThan(x0 + 0.15); // rules motion kept
    phys.dispose();
  });
});
