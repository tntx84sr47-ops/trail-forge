/**
 * WORLD W-A3 stage d: the room server runs the same Jolt collision pass as the web client (?phys=1). With opts.phys a
 * member walking at a tree trunk is stopped on the server; without it (default) the room is unchanged and walks through.
 * A recorded phys room (Jolt preloaded) still replays bit-identically.
 */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { preloadRoomPhys } from '../shared/physics/room-phys.ts';

type R = InstanceType<typeof RoomSim>;
const bodyOf = (r: R, id: string) => (id === r.game.state.activeId ? r.game.state.player : r.game.state.slices[id]!.player);

/** An isolated standing tree near village 0. */
function lonelyTree(r: R) {
  const st = r.game.state;
  const v = st.villages[0]!;
  return st.resources
    .filter((t) => t.kind === 'tree' && t.hp > 0 && !st.resources.some((o) => o !== t && o.hp > 0 && Math.hypot(o.x - t.x, o.z - t.z) < 4))
    .filter((t) => !v.buildings.some((b) => Math.hypot(b.x - t.x, b.z - t.z) < 8))
    .sort((a, b) => Math.hypot(a.x - v.center.x, a.z - v.center.z) - Math.hypot(b.x - v.center.x, b.z - v.center.z))[0]!;
}

/** Walks `id` at the tree from 6 m away with a 'move' command; returns the closest the body got to the trunk. */
function walkAtTree(r: R, id: string) {
  const tree = lonelyTree(r);
  // learn which way 'move z=1' goes for this yaw, on open ground first
  r.place(id, tree.x + 20, tree.z + 20, 0);
  r.advance(0.2);
  const b = bodyOf(r, id);
  const x0 = b.position.x;
  const z0 = b.position.z;
  r.command(id, { type: 'move', x: 0, z: 1 });
  r.advance(1);
  r.command(id, { type: 'move', x: 0, z: 0 });
  r.advance(0.3);
  const dl = Math.hypot(b.position.x - x0, b.position.z - z0);
  expect(dl, 'the member walks at all').toBeGreaterThan(1);
  const dx = (b.position.x - x0) / dl;
  const dz = (b.position.z - z0) / dl;
  r.place(id, tree.x - dx * 6, tree.z - dz * 6, 0);
  r.advance(0.3);
  let minD = Infinity;
  r.command(id, { type: 'move', x: 0, z: 1 });
  for (let i = 0; i < 40; i++) {
    r.advance(0.1);
    const p = bodyOf(r, id).position;
    minD = Math.min(minD, Math.hypot(p.x - tree.x, p.z - tree.z));
  }
  r.command(id, { type: 'move', x: 0, z: 0 });
  return minD;
}

describe('room server on Jolt (opts.phys)', () => {
  it.each([1, 2] as const)('world v%i: two members are stopped by a trunk on the server; no phys walks through', async (V) => {
    await preloadRoomPhys();
    const on = new RoomSim({ seed: 42, worldV: V, phys: true });
    on.join('ann', { profile: 'adult', char: 'hero' });
    on.join('mia', { profile: 'child', char: 'hero' });
    expect(on.phys!.stats.ready, 'live from the first step after a preload').toBe(true);
    const a = walkAtTree(on, 'ann');
    const m = walkAtTree(on, 'mia');
    expect(a, 'ann never through the trunk').toBeGreaterThan(0.6);
    expect(m, 'mia never through the trunk').toBeGreaterThan(0.6);
    expect(on.phys!.stats.members).toBe(2);
    expect(on.phys!.stats.blockedM).toBeGreaterThan(1);

    const off = new RoomSim({ seed: 42, worldV: V });
    off.join('ann', { profile: 'adult', char: 'hero' });
    expect(off.phys).toBeNull();
    expect(walkAtTree(off, 'ann'), 'without phys the hand collision lets the hero reach the trunk').toBeLessThan(0.6);
    console.log(`[W-A3d] v${V}: ${on.phys!.stats.bodies} bodies, sweep ${on.phys!.stats.stepUs} µs/member, minD ann ${a.toFixed(2)} mia ${m.toFixed(2)}`);
    on.phys!.dispose();
  }, 60_000);

  it('a member who leaves drops out of the pass', async () => {
    await preloadRoomPhys();
    const r = new RoomSim({ seed: 7, phys: true });
    r.join('ann', { profile: 'adult', char: 'hero' });
    r.join('mia', { profile: 'child', char: 'hero' });
    r.advance(0.5);
    expect(r.phys!.stats.members).toBe(2);
    r.leave('mia');
    r.advance(0.5);
    expect(r.phys!.stats.members).toBe(1);
    r.phys!.dispose();
  }, 30_000);

  it('a recorded phys room replays bit-identically (Jolt preloaded)', async () => {
    await preloadRoomPhys();
    const r = new RoomSim({ seed: 9, phys: true, record: true });
    r.join('ann', { profile: 'adult', char: 'hero' });
    for (let k = 0; k < 30; k++) {
      r.command('ann', { type: 'move', x: Math.sin(k * 0.3), z: 1 });
      r.advance(0.25);
      r.takeEvents();
    }
    const res = RoomSim.replay(r.log!);
    expect(res.checked).toBeGreaterThan(3);
    expect(res.ok, `first bad tick ${res.firstBad}`).toBe(true);
    r.phys!.dispose();
  }, 60_000);
});
