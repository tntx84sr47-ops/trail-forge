/**
 * Photo mode. One finger orbits, a pinch sets the lens, the shutter writes a jpeg.
 * The live frame is the same scene render. Focus is applied only to the saved file.
 */
import { focalMm, focusRadius } from '@shared/photo-frame.ts';
import { captureCanvasShot } from '../bug-report';
import { t } from '../i18n';
import { closePhoto, openPhoto, photoDrag, photoHold, photoOn, photoPinch, photoPose, setPhotoAperture, setPhotoFocus } from './photo-rig.ts';

let pts = new Map<number, { x: number; y: number }>();
let span = 0;

function paint(): void {
  document.documentElement.classList.toggle('tf-photo', photoHold());
  const bar = document.getElementById('tf-photo-bar');
  const open = document.getElementById('tf-photo-open');
  if (open) open.hidden = photoHold() || !photoOn();
  if (bar) bar.hidden = !photoHold();
  const pose = photoPose();
  const lens = document.getElementById('tf-photo-lens');
  if (lens) lens.textContent = t('photo.lens').replace('{mm}', String(focalMm(pose.fov)));
}

function saveFocused(canvas: HTMLCanvasElement): void {
  const pose = photoPose();
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || pose.aperture < 0.04) return;
  const img = ctx.getImageData(0, 0, w, h);
  const blur = ctx.getImageData(0, 0, w, h);
  const src = img.data;
  const out = blur.data;
  for (let y = 0; y < h; y++) {
    const ny = (y / h) * 2 - 1;
    for (let x = 0; x < w; x++) {
      const nx = (x / w) * 2 - 1;
      const rad = Math.round(focusRadius(nx, ny, pose.focus, pose.aperture));
      const i = (y * w + x) * 4;
      if (rad < 1) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (let oy = -rad; oy <= rad; oy += rad) {
        for (let ox = -rad; ox <= rad; ox += rad) {
          const xx = Math.max(0, Math.min(w - 1, x + ox));
          const yy = Math.max(0, Math.min(h - 1, y + oy));
          const j = (yy * w + xx) * 4;
          r += src[j]!;
          g += src[j + 1]!;
          b += src[j + 2]!;
          n++;
        }
      }
      out[i] = r / n;
      out[i + 1] = g / n;
      out[i + 2] = b / n;
    }
  }
  ctx.putImageData(blur, 0, 0);
}

async function shutter(): Promise<void> {
  const gameCanvas = document.querySelector('#game-canvas') as HTMLCanvasElement | null;
  if (!gameCanvas) return;
  const shot = await captureCanvasShot(gameCanvas, 960);
  if (!shot) return;
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej();
    img.src = shot.dataUrl;
  });
  const off = document.createElement('canvas');
  off.width = img.width;
  off.height = img.height;
  const ctx = off.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(img, 0, 0);
  saveFocused(off);
  const blob = await new Promise<Blob | null>((res) => off.toBlob((b) => res(b), 'image/jpeg', 0.85));
  if (!blob) return;
  (window as unknown as { __tfPhoto?: { bytes: number } }).__tfPhoto = { bytes: blob.size };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'trail-photo.jpg';
  a.click();
}

function onPointer(ev: PointerEvent, phase: 'down' | 'move' | 'up'): void {
  if (!photoHold()) return;
  const stage = document.getElementById('tf-photo-stage');
  if (!stage || ev.target !== stage) return;
  if (phase === 'up') {
    pts.delete(ev.pointerId);
    span = 0;
    return;
  }
  if (phase === 'move' && !pts.has(ev.pointerId)) return;
  pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pts.size >= 2 && phase === 'move') {
    const a = [...pts.values()];
    const d = Math.hypot(a[0]!.x - a[1]!.x, a[0]!.y - a[1]!.y);
    if (span > 12 && d > 12) photoPinch(d / span);
    if (d > 12) span = d;
    paint();
    return;
  }
  if (pts.size === 1 && phase === 'move') {
    const p = pts.get(ev.pointerId)!;
    photoDrag((ev.clientX - p.x) * 0.005, (ev.clientY - p.y) * 0.004);
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    paint();
  }
}

export function mountPhotoUi(getYaw: () => number): void {
  if (!photoOn() || document.getElementById('tf-photo-open')) return;
  const open = document.createElement('button');
  open.id = 'tf-photo-open';
  open.type = 'button';
  open.className = 'tf-photo-open';
  open.textContent = t('photo.open');
  open.addEventListener('pointerup', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openPhoto(getYaw());
    paint();
  });
  const bar = document.createElement('div');
  bar.id = 'tf-photo-bar';
  bar.className = 'tf-photo-bar';
  bar.hidden = true;
  bar.innerHTML = `<span id="tf-photo-lens"></span>
    <label>${t('photo.focus')} <input id="tf-photo-focus" type="range" min="0" max="100" value="45"/></label>
    <label>${t('photo.aperture')} <input id="tf-photo-ap" type="range" min="0" max="100" value="55"/></label>
    <button type="button" id="tf-photo-snap">${t('photo.snap')}</button>
    <button type="button" id="tf-photo-close">${t('photo.close')}</button>`;
  const stage = document.createElement('div');
  stage.id = 'tf-photo-stage';
  stage.className = 'tf-photo-stage';
  document.body.append(open, stage, bar);
  stage.addEventListener('pointerdown', (e) => onPointer(e, 'down'));
  stage.addEventListener('pointermove', (e) => onPointer(e, 'move'));
  stage.addEventListener('pointerup', (e) => onPointer(e, 'up'));
  stage.addEventListener('pointercancel', (e) => onPointer(e, 'up'));
  bar.querySelector('#tf-photo-focus')!.addEventListener('input', (e) => {
    setPhotoFocus(Number((e.target as HTMLInputElement).value) / 100);
  });
  bar.querySelector('#tf-photo-ap')!.addEventListener('input', (e) => {
    setPhotoAperture(Number((e.target as HTMLInputElement).value) / 100);
  });
  bar.querySelector('#tf-photo-snap')!.addEventListener('pointerup', (e) => {
    e.preventDefault();
    void shutter();
  });
  bar.querySelector('#tf-photo-close')!.addEventListener('pointerup', (e) => {
    e.preventDefault();
    closePhoto();
    paint();
  });
  paint();
}
