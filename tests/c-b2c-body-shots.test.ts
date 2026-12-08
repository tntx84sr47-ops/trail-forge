// C-B2c: in Hardcore a shaft that hits a creature sticks in its body and moves with it (client/src/combat/shot-model.ts).
import { describe, it, expect } from 'vitest';
import { ShotModel, BODY_SEC, shotStats, type Creature, type ShotLike } from '../client/src/combat/shot-model.ts';

const flat = () => 0;
const shot = (o: Partial<ShotLike> = {}): ShotLike => ({ id: 's1', kind: 'dart', tool: 'bow', x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 20, ...o });

/** A boar 6 m ahead (+z), facing the shooter. The arrow flies at it and vanishes 0.4 m short of its centre. */
function hitBoar(bodies: boolean) {
  const boar: Creature = { uid: 'b1', x: 0, y: 0, z: 6, yaw: Math.PI, r: 0.5, h: 1.3 };
  const m = new ShotModel();
  const where = () => boar;
  m.update([shot({ z: 5.6 })], 0.016, flat, () => boar, 0, bodies, where);
  m.update([], 0.016, flat, () => boar, 0, bodies, where);
  return { m, boar, where };
}

describe('C-B2c shafts in bodies (Hardcore only)', () => {
  it('Family / Classic: nothing sticks in the creature (and nothing in the ground under it)', () => {
    const { m } = hitBoar(false);
    expect(m.stuck).toHaveLength(0);
  });

  it('Hardcore: the shaft sticks on the body surface, facing the way it flew, at body height', () => {
    const b0 = shotStats.body;
    const { m, boar } = hitBoar(true);
    expect(m.stuck).toHaveLength(1);
    const s = m.stuck[0]!;
    expect(s.where).toBe('body');
    expect(s.uid).toBe('b1');
    const d = Math.hypot(s.x - boar.x, s.z - boar.z);
    expect(d).toBeGreaterThan(boar.r * 0.6);
    expect(d).toBeLessThan(boar.r);
    expect(s.z).toBeLessThan(boar.z); // on the side the arrow came from
    expect(s.y).toBeGreaterThan(boar.h * 0.3 - 1e-9);
    expect(s.y).toBeLessThan(boar.h * 0.85 + 1e-9);
    expect(s.yaw).toBeCloseTo(0, 6); // nose along the flight (+z)
    expect(shotStats.body).toBe(b0 + 1);
  });

  it('it moves and turns with the creature, then falls off after BODY_SEC (S-eb13f78: lands nose-down, one thud)', () => {
    const { m, boar, where } = hitBoar(true);
    const s = m.stuck[0]!;
    const off0 = { dx: s.x - boar.x, dz: s.z - boar.z, dy: s.y - boar.y };
    // the boar runs 3 m to the side and turns half round
    boar.x += 3;
    boar.y = 0.4;
    boar.yaw += Math.PI;
    m.update([], 0.1, flat, () => null, 0, true, where);
    expect(s.x - boar.x).toBeCloseTo(-off0.dx, 6); // offset rotated by π
    expect(s.z - boar.z).toBeCloseTo(-off0.dz, 6);
    expect(s.y - boar.y).toBeCloseTo(off0.dy, 6);
    expect(s.yaw).toBeCloseTo(Math.PI, 6);
    expect(ShotModel.fade(s)).toBe(1);
    let drops = 0;
    for (let t = 0.1; t < BODY_SEC - 0.25; t += 0.1) {
      m.update([], 0.1, flat, () => null, 0, true, where);
      drops += m.drops.length;
    }
    expect(m.stuck[0]!.where).toBe('body');
    expect(ShotModel.fade(m.stuck[0]!)).toBe(1); // stays whole while in the body
    expect(drops).toBe(0);
    const f0 = shotStats.fell;
    for (let i = 0; i < 5; i++) {
      m.update([], 0.1, flat, () => null, 0, true, where);
      drops += m.drops.length;
    }
    expect(drops).toBe(1); // one thud, one frame
    expect(shotStats.fell).toBe(f0 + 1);
    expect(m.stuck).toHaveLength(1);
    const g = m.stuck[0]!;
    expect(g.where).toBe('ground');
    expect(g.uid).toBeUndefined();
    expect(g.y).toBeLessThan(0.01); // on the ground, not hanging in the air
    expect(g.pitch).toBeLessThanOrEqual(-0.35); // nose-down
    expect(Math.hypot(g.x - s.x, g.z - s.z)).toBeLessThan(0.2); // under where it was
    expect(g.x).toBeCloseTo(boar.x - off0.dx, 0);
    // it lies there, then fades away like any ground shaft
    for (let t = 0; t < 10; t += 0.1) m.update([], 0.1, flat, () => null, 0, true, where);
    expect(m.stuck).toHaveLength(0);
  });

  it('it falls at once when the creature is gone (a boss defeated, calmed off, despawned); Hardcore off: gone, no thud', () => {
    const a = hitBoar(true);
    a.m.update([], 0.016, flat, () => null, 0, true, () => null);
    expect(a.m.stuck).toHaveLength(1);
    expect(a.m.stuck[0]!.where).toBe('ground');
    expect(a.m.drops).toHaveLength(1);
    a.m.update([], 0.016, flat, () => null, 0, true, () => null);
    expect(a.m.drops).toHaveLength(0); // the thud list is for one frame only
    const b = hitBoar(true);
    b.m.update([], 0.016, flat, () => null, 0, false, b.where);
    expect(b.m.stuck).toHaveLength(0);
    expect(b.m.drops).toHaveLength(0);
  });

  it('stones and nets never stick, even in Hardcore; a bare `true` from creatureNear (old callers) sticks nothing', () => {
    const boar: Creature = { uid: 'b1', x: 0, y: 0, z: 6, yaw: 0, r: 0.5, h: 1.3 };
    for (const o of [{ kind: 'dart' as const, sling: 1 as const }, { kind: 'net' as const }]) {
      const m = new ShotModel();
      m.update([shot({ ...o, z: 5.6 })], 0.016, flat, () => boar, 0, true, () => boar);
      m.update([], 0.016, flat, () => boar, 0, true, () => boar);
      expect(m.stuck).toHaveLength(0);
    }
    const m = new ShotModel();
    m.update([shot({ z: 5.6 })], 0.016, flat, () => true, 0, true, () => boar);
    m.update([], 0.016, flat, () => true, 0, true, () => boar);
    expect(m.stuck).toHaveLength(0);
  });
});
