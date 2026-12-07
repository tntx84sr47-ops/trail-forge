/**
 * WORLD WQ3 B1 — rowing boats (shared/world/boats.ts) on the real lake of a v1 world and in a two-member room: a boat is
 * built at the shore for 8 planks and floats on deep water; its owner rows it with the normal move input, faster than
 * swimming, and it stops at the shallows (never on land); while seated nobody swims or loses air; the other member rides
 * as a passenger and is carried along; getting out near the shore puts you on the bank; boats are saved (moored, seats
 * empty); refusals: no planks, no water nearby, the boat limit, a stranger rowing.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import type { GameState } from '../shared/types.ts';
import { addItem } from '../shared/inventory.ts';
import { applySaveBlob, decodeSaveCode, serializeState } from '../shared/save.ts';
import { BOAT, boatOf } from '../shared/world/boats.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

/** A shore point of the lake: walk out from the lake centre until the ground is dry. */
function shore(g: { state: GameState; heightAt(x: number, z: number): number; waterLevel: number }) {
  const L = g.state.lake;
  for (let r = 0; r < 400; r += 0.5) {
    const x = L.x + r;
    if (g.heightAt(x, L.z) > g.waterLevel + 0.4) return { x: x + 1, z: L.z, inward: -1 };
  }
  throw new Error('no shore');
}

function solo() {
  const g = createGame({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
  g.tick(0.1);
  const s = shore(g);
  const p = g.state.player.position;
  p.x = s.x;
  p.z = s.z;
  p.y = g.heightAt(s.x, s.z) + 1;
  g.tick(0.05);
  toasts(g);
  return { g, s };
}

describe('WQ3 B1 rowing boats', () => {
  it('built at the shore for planks; rowed over the lake faster than a swim; stops at the shallows; no swimming', () => {
    const { g, s } = solo();
    expect(g.command({ type: 'boatBuild' })).toBe(false);
    expect(toasts(g)).toContain('toast.boat_planks');
    addItem(g.state.inventory, 'plank', 10);
    expect(g.command({ type: 'boatBuild' })).toBe(true);
    expect(g.state.inventory.find((q) => q.id === 'plank')?.qty ?? 0).toBe(2);
    const b = g.state.boats!.find((b) => !b.owner.startsWith('village:'))!;
    expect(g.waterLevel - g.heightAt(b.x, b.z)).toBeGreaterThanOrEqual(BOAT.buildDepth);
    expect(g.command({ type: 'boatBoard' })).toBe(true);
    expect(b.rower).toBe(g.state.activeId);
    // row 6 s toward the lake centre (-x)
    const x0 = b.x;
    g.state.player.yaw = -Math.PI / 2;
    const breath0 = g.state.vitals.breath ?? 0;
    for (let i = 0; i < 60; i++) {
      g.state.player.yaw = -Math.PI / 2;
      g.command({ type: 'move', x: 0, z: 1 } as never);
      g.tick(0.1);
    }
    expect(x0 - b.x).toBeGreaterThan(6 * 2.5); // faster than swimming (~2 m/s)
    expect(g.state.player.swimming).toBe(false);
    expect(Math.abs(g.state.player.position.x - b.x)).toBeLessThan(1);
    expect(g.state.player.position.y).toBeGreaterThan(g.waterLevel);
    expect(g.state.vitals.breath ?? 0).toBeGreaterThanOrEqual(breath0);
    // row back to the shore for a long time: it stops in the water, never on land
    for (let i = 0; i < 300; i++) {
      g.state.player.yaw = Math.PI / 2;
      g.command({ type: 'move', x: 0, z: 1 } as never);
      g.tick(0.1);
    }
    expect(g.waterLevel - g.heightAt(b.x, b.z)).toBeGreaterThanOrEqual(BOAT.minDepth - 0.05);
    expect(b.x).toBeLessThan(s.x);
    // get out: on the bank, dry
    expect(g.command({ type: 'boatLeave' })).toBe(true);
    expect(toasts(g)).toContain('toast.boat_ashore');
    g.tick(0.1);
    expect(boatOf(g.state)).toBeUndefined();
    expect(g.state.player.swimming).toBe(false);
    expect(g.heightAt(g.state.player.position.x, g.state.player.position.z)).toBeGreaterThan(g.waterLevel);
  });

  it('refusals: no water nearby, the boat limit; boats are saved moored with empty seats', () => {
    const { g, s } = solo();
    addItem(g.state.inventory, 'plank', 40);
    const p = g.state.player.position;
    p.x = s.x + 120; // far inland
    g.tick(0.05);
    expect(g.command({ type: 'boatBuild' })).toBe(false);
    expect(toasts(g)).toContain('toast.boat_nowater');
    p.x = s.x;
    g.tick(0.05);
    expect(g.command({ type: 'boatBuild' })).toBe(true);
    expect(g.command({ type: 'boatBuild' })).toBe(true);
    expect(g.command({ type: 'boatBuild' })).toBe(false);
    expect(toasts(g)).toContain('toast.boat_limit');
    g.command({ type: 'boatBoard' });
    const g2 = createGame({ seed: 5 } as never);
    applySaveBlob(g2.state, JSON.parse(decodeSaveCode(serializeState(g.state))));
    expect(g2.state.boats!.filter((b) => !b.owner.startsWith('village:'))).toHaveLength(2);
    expect(g2.state.boats!.filter((b) => !b.owner.startsWith('village:')).every((b) => b.rower === null && b.passenger === null)).toBe(true);
  });

  it('two members: the kid rides as a passenger and is carried; she cannot row dad\'s boat', () => {
    const r = new RoomSim({ seed: 5, worldV: 1, mapId: 'moontrail' } as never);
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'hero' } as never);
    const st = r.game.state;
    r.game.tick(0.1);
    const s = shore(r.game);
    r.place('dad', s.x, s.z);
    r.place('kid', s.x, s.z + 0.5);
    const acc = (id: string) => (id === st.activeId ? st : (st.slices[id] as unknown as GameState));
    addItem(acc('dad').inventory, 'plank', 8);
    const ok = (who: string, c: object) => (r.command(who, c as never) as unknown as { ok: boolean }).ok;
    expect(ok('dad', { type: 'boatBuild' })).toBe(true);
    const b = st.boats!.find((b) => !b.owner.startsWith('village:'))!;
    expect(ok('kid', { type: 'boatBoard' })).toBe(true);
    expect(b.passenger).toBe('kid');
    expect(b.rower).toBeNull(); // she sits; only dad rows
    expect(ok('dad', { type: 'boatBoard' })).toBe(true);
    expect(b.rower).toBe('dad');
    const x0 = b.x;
    for (let i = 0; i < 40; i++) {
      acc('dad').player.yaw = -Math.PI / 2;
      r.command('dad', { type: 'move', x: 0, z: 1 } as never);
      r.advance(0.1);
    }
    expect(x0 - b.x).toBeGreaterThan(8);
    const kp = acc('kid').player.position;
    expect(Math.hypot(kp.x - b.x, kp.z - b.z)).toBeLessThan(1.5);
    expect(acc('kid').player.swimming).toBe(false);
  });
});
