/**
 * Photo framing, pure. The live view only moves the existing camera.
 * Focus blur is applied to the saved picture, not as a second scene pass.
 */

export function clampPhotoDist(dist: number): number {
  return Math.max(2.2, Math.min(8, dist));
}

export function clampPhotoFov(fov: number): number {
  return Math.max(28, Math.min(78, fov));
}

/** 35 mm-style label for the vertical FOV. Wider lens, smaller number. */
export function focalMm(fov: number): number {
  const v = clampPhotoFov(fov) * Math.PI / 180;
  const mm = 24 / (2 * Math.tan(v / 2));
  return Math.round(mm);
}

/** Blur radius in pixels for a point nx, ny in -1..1. Sharp near the focus disk. */
export function focusRadius(nx: number, ny: number, focus: number, aperture: number): number {
  const d = Math.hypot(nx, ny);
  const disk = 0.12 + Math.max(0, Math.min(1, focus)) * 0.5;
  const fall = Math.max(0, d - disk);
  const ap = 0.25 + Math.max(0, Math.min(1, aperture));
  return Math.min(7, fall * ap * 9);
}

/** Eye on a sphere around the hero, kept inside the photo radius. */
export function photoEye(
  hx: number, hy: number, hz: number, yaw: number, pitch: number, dist: number,
): { x: number; y: number; z: number; lx: number; ly: number; lz: number } {
  const d = clampPhotoDist(dist);
  const p = Math.max(-0.55, Math.min(0.85, pitch));
  const cp = Math.cos(p);
  return {
    x: hx - Math.sin(yaw) * cp * d,
    y: hy + 1.15 + Math.sin(p) * d,
    z: hz - Math.cos(yaw) * cp * d,
    lx: hx,
    ly: hy + 1.05,
    lz: hz,
  };
}
