/**
 * Breakwood (forest, ch5): "charges in a line (stagger into a tree); trap from the quest helps".
 * The charge really moves him along the telegraphed line (up to its length). If the charge ends next to a standing
 * tree he crashes into it and staggers (damage ×2 for 2.5 s) — lure him in front of a trunk and step aside.
 */
import type { BossMechanic } from './boss-kit.ts';
import type { GameState } from '../types.ts';

export const BREAKWOOD_TREE_HIT = 3.2;
const treeNear = (state: GameState, x: number, z: number): boolean =>
  state.resources.some((r) => r.kind === 'tree' && r.hp > 0 && Math.hypot(r.x - x, r.z - z) < BREAKWOOD_TREE_HIT);

export const breakwood: BossMechanic = {
  summary: 'Dodge the charge line with a tree behind you: he crashes into the trunk and staggers.',
  tick(c, dt) {
    if (c.b.mode !== 'attack' || c.b.cur !== 'charge' || !c.b.aim) return;
    const a = c.def.attacks.find((x) => x.id === 'charge')!;
    // Rush along the line during the 0.3 s attack window (length / 0.3 s), stop at a tree.
    const speed = a.length / 0.3;
    const fx = Math.sin(c.b.aim.yaw);
    const fz = Math.cos(c.b.aim.yaw);
    const done = Math.hypot(c.b.x - c.b.aim.x, c.b.z - c.b.aim.z);
    if (done >= a.length || treeNear(c.state, c.b.x, c.b.z)) return;
    const s = Math.min(speed * dt, a.length - done);
    c.b.x += fx * s;
    c.b.z += fz * s;
    c.b.y = c.env.heightAt(c.b.x, c.b.z);
  },
  afterAttack: (c, a) => (a.id === 'charge' && treeNear(c.state, c.b.x, c.b.z) ? 'stagger' : undefined),
};
