/* LEAD P0-5 — the reticle turns red on every creature a shot can reach, not only on animals (purple Murk kin, bosses). */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { aimFoeAt } from '../shared/combat/aim-target.ts';
import { ensureCombat } from '../shared/combat/mobs.ts';
import type { InvStack } from '../shared/types.ts';

function aimAt(id: string, dist: number) {
  const g = createGame({ seed: 3 });
  g.command({ type: 'setFamily', on: true });
  if (!g.state.hotbar.includes('dart_rifle')) {
    g.state.inventory.push({ id: 'dart_rifle', qty: 1 } as InvStack);
    g.command({ type: 'setHotbarItem', slot: 3, itemId: 'dart_rifle' });
  }
  g.command({ type: 'hotbar', slot: g.state.hotbar.indexOf('dart_rifle') });
  for (const a of g.state.animals) a.x += 500; // no animal in the way
  const p = g.state.player.position;
  p.y = g.heightAt(p.x, p.z) + 0.1;
  g.state.player.yaw = 0; // forward = +z
  g.state.player.pitch = -0.05;
  const mz = p.z + dist;
  const m = { uid: 'qa1', id, x: p.x, y: g.heightAt(p.x, mz), z: mz, yaw: Math.PI, mode: 'idle', t: 0, bar: 40, barMax: 40, home: { x: p.x, z: mz } };
  ensureCombat(g.state).mobs.push(m as never);
  g.tick(0.02);
  return { g, m };
}

describe('LEAD P0-5: the reticle reacts to every foe', () => {
  it('a purple Murk slug straight ahead turns the reticle red (it never did: only animals counted)', () => {
    const { g } = aimAt('murk_slug', 8);
    expect(g.state.aimTargetId).toBe('mob:qa1');
  });
  it('a calmed creature does not (a shot would pass through it)', () => {
    const { g, m } = aimAt('murk_swarm', 8);
    expect(g.state.aimTargetId).toBe('mob:qa1');
    (m as { mode: string }).mode = 'calmed';
    g.tick(0.02);
    expect(g.state.aimTargetId).toBeNull();
  });
  it('the same reach as the real hit test: bosses by their height, mobs within 1.6 m', () => {
    const g = createGame({ seed: 3 });
    const c = ensureCombat(g.state);
    c.mobs.push({ uid: 'm', id: 'murk_mole', x: 0, y: 0, z: 0, mode: 'idle' } as never);
    expect(aimFoeAt(g.state, 1.5, 0.6, 0)).toBe('mob:m');
    expect(aimFoeAt(g.state, 1.7, 0.6, 0)).toBeNull();
    (c.bosses ??= []).push({ uid: 'b', id: 'boss_tinnik', x: 20, y: 0, z: 0, mode: 'idle' } as never);
    expect(aimFoeAt(g.state, 21.8, 1.5, 0)).toBe('boss:b');
  });
});
