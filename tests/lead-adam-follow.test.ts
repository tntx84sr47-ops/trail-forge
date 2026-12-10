/* LEAD S-7c11316: Adam keeps up (owner P0). Pure follow step + the real game loop. */
import { describe, it, expect } from 'vitest';
import { followStep, wantedSpeed, gaitFor, adamSpeed, FOLLOW_STOP, FOLLOW_ACCEL, FOLLOW_MAX, FOLLOW_LEASH, FOLLOW_REJOIN } from '../shared/companion-follow.ts';
import { createGame } from '../shared/create-game.ts';

const mk = (x = 0, z = 0) => ({ x, z, yaw: 0, anim: 'idle' });
function chase(heroSpeed: number, start: number, seconds: number) {
  const c = mk(0, 0);
  let hz = start;
  const dt = 1 / 30;
  let maxJerk = 0;
  let prev = 0;
  for (let t = 0; t < seconds; t += dt) {
    hz += heroSpeed * dt;
    const v = followStep(c, 0, hz, heroSpeed, dt);
    maxJerk = Math.max(maxJerk, Math.abs(v - prev) / dt);
    prev = v;
  }
  return { gap: Math.hypot(0 - c.x, hz - c.z), c, maxJerk };
}

describe('Adam follows (S-7c11316)', () => {
  it('a walking hero, a sprinting hero and a horse (9 m/s) all end with Adam beside them, not left behind', () => {
    for (const hs of [3.8, 5.2, 6.4, 9]) {
      const { gap } = chase(hs, 6, 40);
      expect(gap, `hero ${hs} m/s`).toBeLessThan(4.5);
    }
  });
  it('catch-up is gradual: speed never changes faster than the acceleration or brake allow', () => {
    const { maxJerk } = chase(6.4, 12, 20);
    expect(maxJerk).toBeLessThanOrEqual(16.01);
    const c = mk(0, 0);
    const v1 = followStep(c, 0, 20, 6, 1 / 30);
    expect(v1).toBeLessThanOrEqual(FOLLOW_ACCEL / 30 + 1e-9);
  });
  it('never exceeds the cap and never walks into the hero', () => {
    const c = mk(0, 0);
    let top = 0;
    for (let i = 0; i < 600; i++) top = Math.max(top, followStep(c, 0, 30, 9, 1 / 30));
    expect(top).toBeLessThanOrEqual(FOLLOW_MAX);
    expect(Math.hypot(c.x, 30 - c.z)).toBeGreaterThanOrEqual(FOLLOW_STOP * 0.85);
    expect(followStep(c, 0, 30, 0, 1 / 30)).toBeLessThan(0.5);
    expect(c.anim).toBe('idle');
  });
  it('very far away he rejoins just behind the hero, with the hero\'s speed', () => {
    const c = mk(0, 0);
    followStep(c, 0, FOLLOW_LEASH + 20, 6.4, 1 / 30);
    expect(Math.hypot(c.x, c.z - (FOLLOW_LEASH + 20))).toBeCloseTo(FOLLOW_REJOIN, 3);
    expect(adamSpeed(c)).toBeGreaterThanOrEqual(3.6);
  });
  it('wanted speed: zero at the hero, the hero\'s pace when close, faster when behind, gait names follow speed', () => {
    expect(wantedSpeed(1, 6)).toBe(0);
    expect(wantedSpeed(10, 3.8)).toBeGreaterThan(wantedSpeed(3.5, 3.8));
    expect(gaitFor(0)).toBe('idle');
    expect(gaitFor(3)).toBe('walk');
    expect(gaitFor(4.5)).toBe('run');
    expect(gaitFor(7)).toBe('sprint');
  });
  it('in the real game: Adam stays near a hero who runs for a while', () => {
    const g = createGame({ seed: 5, mapId: 'moontrail', character: 'hero', companion: true } as never);
    const s = g.state;
    g.command({ type: 'move', x: 0, z: 1, sprint: true } as never);
    for (let i = 0; i < 20 * 30; i++) g.tick(1 / 30);
    const d = Math.hypot(s.player.position.x - s.companion.x, s.player.position.z - s.companion.z);
    expect(d).toBeLessThan(6);
  });
});

describe('Adam follow survives a save/restore (S-7c11316)', () => {
  it('a copy of the companion made mid-run continues exactly like the original', () => {
    const a = { x: 0, z: 0, yaw: 0, anim: 'idle', v: undefined as number | undefined };
    let hz = 5;
    for (let i = 0; i < 60; i++) { hz += 6.4 / 30; followStep(a, 0, hz, 6.4, 1 / 30); }
    const b = JSON.parse(JSON.stringify(a)) as typeof a; // what a save, a room restart or a replay checkpoint keeps
    for (let i = 0; i < 90; i++) { hz += 6.4 / 30; followStep(a, 0, hz, 6.4, 1 / 30); followStep(b, 0, hz, 6.4, 1 / 30); }
    expect(b).toEqual(a);
  });
});
