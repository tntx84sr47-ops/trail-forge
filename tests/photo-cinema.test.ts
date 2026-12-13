import { describe, expect, it } from 'vitest';
import { clampPhotoDist, clampPhotoFov, focalMm, focusRadius, photoEye } from '../shared/photo-frame';
import { flyPose, sunsetWindow, smooth } from '../shared/cinema-fly';
import { motionBuzz } from '../shared/motion-buzz';

describe('photo frame', () => {
  it('keeps the camera inside a radius and names the lens', () => {
    expect(clampPhotoDist(1)).toBe(2.2);
    expect(clampPhotoDist(20)).toBe(8);
    expect(clampPhotoFov(10)).toBe(28);
    expect(focalMm(50)).toBeGreaterThan(20);
    expect(focalMm(28)).toBeGreaterThan(focalMm(70));
    const eye = photoEye(0, 1, 0, 0, 0, 4);
    expect(Math.hypot(eye.x, eye.z)).toBeGreaterThan(2);
    expect(Math.hypot(eye.x, eye.z)).toBeLessThanOrEqual(8.1);
  });

  it('blurs away from the focus disk and stays sharp inside it', () => {
    expect(focusRadius(0, 0, 0.5, 0.8)).toBe(0);
    expect(focusRadius(0.9, 0, 0.2, 0.9)).toBeGreaterThan(1);
  });
});

describe('cinema fly', () => {
  it('starts wide and ends closer, and sunset is a narrow band of the day', () => {
    const a = flyPose('mount', 0, 0, 1, 0, 0);
    const b = flyPose('mount', 1, 0, 1, 0, 0);
    const da = Math.hypot(a.x, a.z);
    const db = Math.hypot(b.x, b.z);
    expect(da).toBeGreaterThan(db);
    expect(smooth(0)).toBe(0);
    expect(smooth(1)).toBe(1);
    expect(sunsetWindow(0.75)).toBe(true);
    expect(sunsetWindow(0.3)).toBe(false);
    const camp = flyPose('camp', 0.5, 10, 0, 10, 0);
    expect(Math.hypot(camp.x - 10, camp.z - 10)).toBeGreaterThan(2);
  });
});

describe('motion buzz', () => {
  it('buzzes the takeoff and the landing, not the frames in between', () => {
    expect(motionBuzz(0, true, 8.6, false)).toBe('jump');
    expect(motionBuzz(6, false, 4, false)).toBe(null);
    expect(motionBuzz(-6, false, 0, true)).toBe('land');
    expect(motionBuzz(0, true, 0, true)).toBe(null);
  });
});
