// S-ee7c519: a boss that enters a new phase shakes off every shaft in its body (client/src/combat/shot-model.ts).
import { describe, it, expect } from 'vitest';
import { ShotModel, SHAKE_FLING, shotStats, type Creature, type ShotLike } from '../client/src/combat/shot-model.ts';

const flat = () => 0;
const shot = (id: string, x: number): ShotLike => ({ id, kind: 'dart', tool: 'bow', x, y: 1.5, z: 4.2, vx: 0, vy: 0, vz: 20 });

/** A boss 6 m ahead (+z) with two arrows in it (Hardcore) and a boar with one. */
function stuckBoss() {
  const boss: Creature = { uid: 'B', x: 0, y: 0, z: 6, yaw: Math.PI, r: 1.4, h: 2.6 };
  const boar: Creature = { uid: 'b', x: 10, y: 0, z: 6, yaw: 0, r: 0.5, h: 1.3 };
  const m = new ShotModel();
  const at = (uid: string) => (uid === 'B' ? boss : uid === 'b' ? boar : null);
  const near = (x: number) => (x > 5 ? boar : boss);
  m.update([shot('a1', -0.5), shot('a2', 0.5), { ...shot('a3', 10), z: 5.6 }], 0.016, flat, near, 0, true, at);
  m.update([], 0.016, flat, near, 0, true, at);
  return { m, boss, boar, at, near };
}

describe('S-ee7c519 a new boss phase shakes the shafts off', () => {
  it('only the step into phase shakes; every shaft of that boss falls outward, nose-down, the others stay', () => {
    const { m, boss, at, near } = stuckBoss();
    expect(m.stuck.filter((s) => s.where === 'body')).toHaveLength(3);
    const before = m.stuck.filter((s) => s.uid === 'B').map((s) => ({ s, d: Math.hypot(s.x - boss.x, s.z - boss.z) }));
    m.watchBosses([{ uid: 'B', mode: 'attack' }]); // first sight: no shake
    m.update([], 0.016, flat, near, 0, true, at);
    expect(m.stuck.filter((s) => s.where === 'body')).toHaveLength(3);
    const sh0 = shotStats.shaken;
    m.watchBosses([{ uid: 'B', mode: 'phase' }]);
    expect(shotStats.shaken).toBe(sh0 + 2);
    m.update([], 0.016, flat, near, 0, true, at);
    expect(m.drops).toHaveLength(2);
    for (const { s, d } of before) {
      expect(s.where).toBe('ground');
      expect(s.uid).toBeUndefined();
      expect(s.pitch).toBeLessThanOrEqual(-0.35);
      expect(Math.abs(Math.hypot(s.x - boss.x, s.z - boss.z) - (d + SHAKE_FLING))).toBeLessThan(0.15); // the nose sinks a few cm along its heading
    }
    const boarShaft = m.stuck.find((s) => s.where === 'body');
    expect(boarShaft?.uid).toBe('b');
    // staying in phase does not shake again; a later phase with fresh shafts does
    m.watchBosses([{ uid: 'B', mode: 'phase' }]);
    expect(shotStats.shaken).toBe(sh0 + 2);
  });

  it('shakeOff with nothing stuck is harmless; a gone body still drops its shafts straight down', () => {
    const { m, at, near } = stuckBoss();
    expect(m.shakeOff('nobody')).toBe(0);
    const s = m.stuck.find((q) => q.uid === 'B')!;
    const x0 = s.x, z0 = s.z;
    m.shakeOff('B');
    m.update([], 0.016, flat, near, 0, true, (uid) => (uid === 'B' ? null : at(uid)));
    expect(s.where).toBe('ground');
    expect(Math.hypot(s.x - x0, s.z - z0)).toBeLessThan(0.15); // no fling, only the nose sinking
  });
});
