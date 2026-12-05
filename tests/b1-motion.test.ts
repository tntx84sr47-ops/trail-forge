// OD-2b (COMBAT, claude5): body motion for mobs and bosses (client/src/combat/motion.ts, no three.js import).
import { describe, it, expect } from 'vitest';
import { Motion, RUN_REF, WALK_REF } from '../client/src/combat/motion.ts';

const DT = 1 / 60;
/** Drive one creature along +z at `speed` m/s for `sec` seconds in `mode`; returns the last pose (copied). */
function drive(m: Motion, uid: string, kind: 'mob' | 'boss', mode: string, speed: number, sec: number, size = 1, z0 = 0) {
  let z = z0;
  let p = m.step(uid, kind, mode, 0, z, 0, 0, size);
  for (let t = 0; t < sec; t += DT) {
    m.tick(DT);
    z += speed * DT;
    p = m.step(uid, kind, mode, 0, z, 0, DT, size);
  }
  return { ...p, z };
}

describe('OD-2b body motion', () => {
  it('a mob wandering in idle mode walks (leg clip by real speed) instead of sliding with the idle pose', () => {
    const p = drive(new Motion(), 'w', 'mob', 'idle', 0.9, 2);
    expect(p.clip).toBe('walk');
    expect(p.clipSpeed).toBeCloseTo(0.9 / WALK_REF, 1);
    expect(p.speed).toBeCloseTo(0.9, 1);
  });

  it('a standing mob keeps its mode clip; an approaching one that stands still does not run on the spot', () => {
    expect(drive(new Motion(), 'a', 'mob', 'idle', 0, 1).clip).toBeNull();
    expect(drive(new Motion(), 'b', 'mob', 'approach', 0, 1).clip).toBe('idle');
  });

  it('approach / flee run with legs matched to speed, lean into the run and bank into turns', () => {
    const m = new Motion();
    const p = drive(m, 'r', 'mob', 'approach', 4.2, 2);
    expect(p.clip).toBe('run');
    expect(p.clipSpeed).toBeCloseTo(4.2 / RUN_REF, 1);
    expect(p.lean).toBeGreaterThan(0.1);
    // a hard left turn at speed banks the body
    let x = 0, z = p.z, yaw = 0, roll = 0;
    for (let t = 0; t < 0.5; t += DT) {
      m.tick(DT);
      yaw += 2 * DT;
      x += Math.sin(yaw) * 4.2 * DT;
      z += Math.cos(yaw) * 4.2 * DT;
      roll = m.step('r', 'mob', 'approach', x, z, yaw, DT).roll;
    }
    expect(roll).toBeLessThan(-0.05);
  });

  it('a teleport (respawn / reload) is not read as a sprint', () => {
    const m = new Motion();
    drive(m, 't', 'mob', 'idle', 0, 1);
    m.tick(DT);
    const p = m.step('t', 'mob', 'idle', 0, 50, 0, DT);
    expect(p.speed).toBeLessThan(0.5);
    expect(p.clip).toBeNull();
  });

  it('notice: a startled hop; telegraph: rear back and crouch; attack: lunge forward', () => {
    const m = new Motion();
    drive(m, 'n', 'mob', 'idle', 0, 0.5);
    expect(drive(m, 'n', 'mob', 'notice', 0, 0.2).dy).toBeGreaterThan(0.1);
    const early = drive(m, 'n', 'mob', 'telegraph', 0, 0.1);
    const late = drive(m, 'n', 'mob', 'telegraph', 0, 0.6);
    expect(late.lean).toBeLessThan(early.lean);
    expect(late.sy).toBeLessThan(1);
    expect(drive(m, 'n', 'mob', 'attack', 0, 0.15).fwd).toBeGreaterThan(0.25);
  });

  it('a boss approaching dips on heavy footfalls and leans; amplitudes grow with its size', () => {
    const m = new Motion();
    let minDy = 0;
    let z = 0;
    m.step('B', 'boss', 'approach', 0, 0, 0, 0, 2);
    for (let t = 0; t < 2; t += DT) {
      m.tick(DT);
      z += 2.5 * DT;
      const p = m.step('B', 'boss', 'approach', 0, z, 0, DT, 2);
      minDy = Math.min(minDy, p.dy);
      if (t > 1) expect(p.lean).toBeGreaterThan(0.04);
    }
    expect(minDy).toBeLessThan(-0.05);
    const small = drive(new Motion(), 's', 'boss', 'phase', 0, 0.4, 1).dy;
    const big = drive(new Motion(), 'g', 'boss', 'phase', 0, 0.4, 3).dy;
    expect(big).toBeGreaterThan(small * 2);
  });

  it('calmed settles down; defeated (Hardcore) tips over; stagger wobbles and fades', () => {
    expect(drive(new Motion(), 'c', 'mob', 'calmed', 0, 1.5).dy).toBeLessThan(-0.05);
    expect(drive(new Motion(), 'd', 'boss', 'defeated', 0, 1.5, 2).roll).toBeGreaterThan(1);
    const m = new Motion();
    const a = Math.abs(drive(m, 'x', 'mob', 'stagger', 0, 0.1).roll);
    const b = Math.abs(drive(new Motion(), 'y', 'mob', 'stagger', 0, 2.5).roll);
    expect(b).toBeLessThan(Math.max(0.02, a));
  });

  it('no per-frame allocation: one shared pose object; gone creatures are swept', () => {
    const m = new Motion();
    const a = m.step('1', 'mob', 'idle', 0, 0, 0, DT);
    const b = m.step('2', 'mob', 'idle', 0, 0, 0, DT);
    expect(a).toBe(b);
    m.sweep();
    m.step('1', 'mob', 'idle', 0, 0, 0, DT);
    m.sweep();
    m.sweep();
    expect(m.size).toBe(0);
  });
});
