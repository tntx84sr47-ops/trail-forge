// C-B4: creature smoothing under real network timing (4 Hz frames, ping, jitter, 10 cm rounding) and local 20 Hz.
import { describe, it, expect } from 'vitest';
import { Smoother, type Pose } from '../client/src/combat/smooth.ts';

/** A wolf walks 3 m/s, turns, stops for a second, then dashes 7 m/s. */
const truth = (t: number): Pose => {
  if (t < 3) return { x: 3 * t, y: 0, z: 0, yaw: 0 };
  if (t < 5) {
    const a = (t - 3) * 0.8;
    return { x: 9 + Math.sin(a) * 3.75, y: 0, z: 3.75 - Math.cos(a) * 3.75, yaw: a };
  }
  const b = truth(4.999);
  if (t < 6) return b;
  return { x: b.x + 7 * (t - 6), y: 0, z: b.z, yaw: b.yaw };
};
const q = (v: number) => Math.round(v * 10) / 10;

interface Result {
  cv: number;
  meanErr: number;
  overshoot: number;
}

/** Drive a Smoother at 60 fps with samples every `interval` s arriving after ping/2 ± jitter. */
function drive(interval: number, ping: number, jitter: number, inPlace = false, behind?: number): Result {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const arrivals: { at: number; p: Pose }[] = [];
  for (let st = 0; st < 8; st += interval) {
    const p = truth(st);
    arrivals.push({ at: st + ping / 2 + (rnd() - 0.5) * 2 * jitter, p: { x: q(p.x), y: 0, z: q(p.z), yaw: q(p.yaw) } });
  }
  arrivals.sort((a, b) => a.at - b.at);
  const s = new Smoother(behind);
  const live: Pose = { ...arrivals[0]!.p }; // a local game mutates one object in place
  let target = arrivals[0]!.p;
  let ai = 0;
  const dt = 1 / 60;
  let prev: Pose | null = null;
  const speeds: number[] = [];
  let errSum = 0;
  let n = 0;
  let overshoot = 0;
  const stop = truth(4.999);
  for (let t = 0.5; t < 8; t += dt) {
    while (ai < arrivals.length && arrivals[ai]!.at <= t) target = arrivals[ai++]!.p;
    if (inPlace) Object.assign(live, target);
    const r = s.follow('wolf', inPlace ? live : target, dt, ai); // sample id = frames received (state.tickNo in the game)
    if (prev && t > 1 && t < 2.8) speeds.push(Math.hypot(r.x - prev.x, r.z - prev.z) / dt);
    if (t > 1) {
      const tr = truth(t);
      errSum += Math.hypot(tr.x - r.x, tr.z - r.z);
      n++;
    }
    // how far the drawn wolf runs past the spot where it stopped (along its heading)
    if (t > 5 && t < 6) overshoot = Math.max(overshoot, (r.x - stop.x) * Math.cos(stop.yaw) + (r.z - stop.z) * Math.sin(stop.yaw));
    prev = { x: r.x, y: r.y, z: r.z, yaw: r.yaw };
  }
  const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  const sd = Math.sqrt(speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / speeds.length);
  return { cv: sd / mean, meanErr: errSum / n, overshoot };
}

describe('C-B4 creature smoothing', () => {
  it('4 Hz room frames, 150 ms ping ± 40 ms: steady walk (speed variation < 0.3; C3 easing: 0.83), error below C3 (1.01 m)', () => {
    const r = drive(0.25, 0.15, 0.04);
    console.log('C-B4 4 Hz:', JSON.stringify(r));
    expect(r.cv).toBeLessThan(0.3);
    expect(r.meanErr).toBeLessThan(0.95);
  });

  it('heavy jitter (± 100 ms) still beats plain easing', () => {
    const r = drive(0.25, 0.15, 0.1);
    console.log('C-B4 jitter 100:', JSON.stringify(r));
    expect(r.cv).toBeLessThan(0.6); // C3 easing: 0.87
    expect(r.meanErr).toBeLessThan(0.95);
  });

  it('local game (20 Hz, objects mutated in place): smooth and close', () => {
    const r = drive(0.05, 0, 0, true);
    console.log('C-B4 local:', JSON.stringify(r));
    expect(r.cv).toBeLessThan(0.25);
    expect(r.meanErr).toBeLessThan(0.5);
  });

  it('a creature that stops settles on its spot (no lasting rubber-band)', () => {
    const r = drive(0.25, 0.15, 0.04);
    expect(r.overshoot).toBeLessThan(0.25);
  });

  it('teleport snaps, yaw turns the short way, a forgotten key starts fresh', () => {
    const s = new Smoother();
    s.follow('b', { x: 0, y: 0, z: 0, yaw: 3.1 }, 0.016);
    const p = s.follow('b', { x: 0, y: 0, z: 0, yaw: -3.1 }, 0.05);
    expect(Math.abs(p.yaw)).toBeGreaterThan(3.09);
    expect(s.follow('b', { x: 20, y: 0, z: 0, yaw: 0 }, 0.05).x).toBe(20);
    s.keep(new Set());
    expect(s.follow('b', { x: 50, y: 0, z: 0, yaw: 0 }, 0.05).x).toBe(50);
  });
});
