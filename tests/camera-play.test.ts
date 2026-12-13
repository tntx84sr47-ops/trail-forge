import { describe, expect, it } from 'vitest';
import {
  blocksView,
  eyeCatch,
  gallopFov,
  glideCaption,
  liftPrompt,
  occludeDist,
  orbitReturn,
  pinchDist,
  talkCam,
  talkClear,
} from '../shared/camera-play';

describe('camera play', () => {
  it('pulls the boom back only when the camera would sit inside a solid', () => {
    const inside = occludeDist(0, 1.5, 0, 0, 0, 1, 5.5, [{ x: 0, y: 1.5, z: 5, r: 1 }]);
    expect(inside).toBeLessThan(4);
    const clear = occludeDist(0, 1.5, 0, 0, 0, 1, 5.5, [{ x: 0, y: 1.5, z: 3, r: 0.8 }]);
    expect(clear).toBeCloseTo(5.5);
  });

  it('knows when a crown stands between the camera and the hero', () => {
    expect(blocksView(0, 2, 5.5, 0, 1.5, 0, 0, 2, 2.8, 1.7)).toBe(true);
    expect(blocksView(0, 2, 5.5, 0, 1.5, 0, 8, 2, 2.8, 1.2)).toBe(false);
  });

  it('clamps a pinch and eases the orbit back behind the hero', () => {
    expect(pinchDist(5.5, 2)).toBeCloseTo(5.5 / 1.8);
    expect(pinchDist(5.5, 0.2)).toBeLessThanOrEqual(9);
    expect(pinchDist(3, 3)).toBeGreaterThanOrEqual(2.4);
    const held = orbitReturn(0.8, 0.2, 0.1, true);
    expect(held.yaw).toBeCloseTo(0.8);
    const back = orbitReturn(0.8, 0.2, 0.4, false);
    expect(Math.abs(back.yaw)).toBeLessThan(0.8);
    expect(Math.abs(back.pitch)).toBeLessThan(0.2);
  });

  it('frames a talk from the side of the two speakers', () => {
    const t = talkCam(0, 1, 0, 4, 0);
    expect(Math.hypot(t.x - 2, t.z - 0)).toBeGreaterThan(2);
    expect(t.ly).toBeGreaterThan(1);
  });

  it('lifts a prompt that would cover the face, and shows the glide line while the camera is catching up', () => {
    expect(liftPrompt(220, 478, 956, 440)).toBe(124);
    expect(liftPrompt(20, 478, 956, 440)).toBe(20);
    expect(liftPrompt(220, 478, 956, 440, 2)).toBe(52);
    expect(glideCaption(0.4)).toBe(true);
    expect(glideCaption(0)).toBe(false);
  });

  it('steps a talk sideways until the speakers are clear of a crown', () => {
    const blocked = talkClear(0, 1, 0, 4, 0, [{ x: 2, y: 2.3, z: 3.1, r: 1.4 }]);
    expect(blocked.z).toBeLessThan(0);
    const open = talkCam(0, 1, 0, 4, 0);
    expect(open.z).toBeGreaterThan(0);
  });

  it('a horse hop and a dismount do not move the eye the whole way in one frame', () => {
    const hop = 0.58;
    const dt = 1 / 60;
    const mid = eyeCatch(1.6, 1.6 + hop, dt);
    expect(mid - 1.6).toBeLessThan(hop * 0.5);
    expect(mid).toBeGreaterThan(1.6);
    const down = eyeCatch(2.1, 1.55, dt);
    expect(2.1 - down).toBeLessThan(0.5);
    expect(eyeCatch(1, 1.02, dt)).toBeCloseTo(1.02);
  });

  it('gallop opens the lens a little and walk does not', () => {
    expect(gallopFov(60, true, 'gallop')).toBe(65);
    expect(gallopFov(60, true, 'canter')).toBe(62.5);
    expect(gallopFov(60, true, 'walk')).toBe(60);
    expect(gallopFov(60, false, 'gallop')).toBe(60);
  });
});
