// S-90dc1cf: a kept aim is let go after 20 s with nothing happening (client/src/combat/aim-idle.ts).
import { describe, it, expect } from 'vitest';
import { AIM_IDLE_S, AimIdle } from '../client/src/combat/aim-idle.ts';

describe('S-90dc1cf aim idle', () => {
  it('20 s still → let go once; a look, a shot, held Fire, a panel or not aiming restart the clock', () => {
    const a = new AimIdle();
    let now = 0;
    const run = (sec: number, o: Partial<{ aiming: boolean; yaw: number; pitch: number; shots: number; held: boolean; panel: boolean }> = {}) => {
      let out = false;
      for (let t = 0; t < sec; t += 0.5) out = a.tick(o.aiming ?? true, o.yaw ?? 0, o.pitch ?? 0, o.shots ?? 0, o.held ?? false, o.panel ?? false, (now += 0.5)) || out;
      return out;
    };
    expect(run(AIM_IDLE_S - 1)).toBe(false);
    expect(run(0.5, { yaw: 0.2 })).toBe(false); // looked around
    expect(run(AIM_IDLE_S - 1, { yaw: 0.2 })).toBe(false);
    expect(run(0.5, { yaw: 0.2, shots: 1 })).toBe(false); // a shot
    expect(run(AIM_IDLE_S - 1, { yaw: 0.2, shots: 1 })).toBe(false);
    expect(run(5, { yaw: 0.2, shots: 1, held: true })).toBe(false); // Fire held (a spin / draw)
    expect(run(5, { yaw: 0.2, shots: 1, panel: true })).toBe(false);
    expect(run(AIM_IDLE_S + 1, { yaw: 0.2, shots: 1 })).toBe(true);
    expect(run(AIM_IDLE_S + 1, { aiming: false, yaw: 0.2, shots: 1 })).toBe(false); // not aiming: nothing to let go
  });
});
