// S-6d679bd: a boss shrugs (quick shoulder roll) when it shakes its shafts off at a phase change.
import { describe, it, expect } from 'vitest';
import { SHRUG_SEC, shrugPose } from '../client/src/combat/dizzy-pose.ts';
import { ShotModel, shakeQueue, type Creature, type ShotLike } from '../client/src/combat/shot-model.ts';

describe('S-6d679bd shrug', () => {
  it('a few quick rolls that fade out, nothing outside the window', () => {
    expect(shrugPose(-0.1).roll).toBe(0);
    expect(shrugPose(SHRUG_SEC).roll).toBe(0);
    let flips = 0;
    let prev = 0;
    let peak = 0;
    for (let t = 0; t < SHRUG_SEC; t += 0.005) {
      const r = shrugPose(t).roll;
      if (prev !== 0 && Math.sign(r) !== Math.sign(prev)) flips++;
      prev = r;
      peak = Math.max(peak, Math.abs(r));
    }
    expect(flips).toBeGreaterThanOrEqual(5); // several shakes
    expect(peak).toBeLessThan(0.2); // small
    expect(Math.abs(shrugPose(SHRUG_SEC * 0.95).roll)).toBeLessThan(0.02); // fades
  });

  it('only a real shake (shafts in it) queues the shrug', () => {
    shakeQueue.length = 0;
    const m = new ShotModel();
    expect(m.shakeOff('B')).toBe(0);
    expect(shakeQueue).toEqual([]);
    const boss: Creature = { uid: 'B', x: 0, y: 0, z: 6, yaw: Math.PI, r: 1.4, h: 2.6 };
    const shot: ShotLike = { id: 'a', kind: 'dart', tool: 'bow', x: 0, y: 1.5, z: 4.2, vx: 0, vy: 0, vz: 20 };
    m.update([shot], 0.016, () => 0, () => boss, 0, true, () => boss);
    m.update([], 0.016, () => 0, () => boss, 0, true, () => boss);
    m.watchBosses([{ uid: 'B', mode: 'attack' }]);
    m.watchBosses([{ uid: 'B', mode: 'phase' }]);
    expect(shakeQueue).toEqual(['B']);
  });
});
