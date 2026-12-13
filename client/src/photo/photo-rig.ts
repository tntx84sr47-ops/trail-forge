/**
 * The free camera while a photo is being framed. It stays inside a radius of the hero.
 * ?photo=0 removes the button and ignores an open request.
 */
import { clampPhotoDist, clampPhotoFov } from '@shared/photo-frame.ts';
import { switched } from '../ui/play-flags.ts';

export function photoOn(): boolean {
  return switched('photo', false);
}

let open = false;
let yaw = 0;
let pitch = 0.15;
let dist = 4.6;
let fov = 48;
let focus = 0.45;
let aperture = 0.55;

export function photoHold(): boolean {
  return open && photoOn();
}

export function photoPose(): { yaw: number; pitch: number; dist: number; fov: number; focus: number; aperture: number } {
  return { yaw, pitch, dist: clampPhotoDist(dist), fov: clampPhotoFov(fov), focus, aperture };
}

export function openPhoto(heroYaw: number): void {
  if (!photoOn()) return;
  open = true;
  yaw = heroYaw;
  pitch = 0.15;
  dist = 4.6;
}

export function closePhoto(): void {
  open = false;
}

export function photoDrag(dx: number, dy: number): void {
  yaw -= dx;
  pitch = Math.max(-0.5, Math.min(0.8, pitch + dy));
}

export function photoPinch(ratio: number): void {
  const r = Math.max(0.7, Math.min(1.4, ratio));
  fov = clampPhotoFov(fov / r);
  dist = clampPhotoDist(dist / r);
}

export function setPhotoFocus(v: number): void {
  focus = Math.max(0, Math.min(1, v));
}

export function setPhotoAperture(v: number): void {
  aperture = Math.max(0, Math.min(1, v));
}
