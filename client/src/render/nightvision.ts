/**
 * GFX-NIGHTVISION (LIVEOPS) — «the night as the eye sees it». Rules and numbers: nightvision-model.ts.
 * Runs right after sky.update(): scales/tints what sky.ts set this frame (no accumulation), and once low-passes the
 * night panorama into a starless glow so the real GFX-REALSKY stars and Milky Way are the only ones in the sky.
 */
import * as THREE from 'three';
import type { SkyRig } from './sky';
import { NV, blurWrap, halvingChain, moonlight, nightvisionOff } from './nightvision-model';

type St = { timeOfDay?: number; simTime?: number; weather?: string };

export type NightVisionStats = { on: boolean; age: number; key: number; amb: number; sky: number; pano: string };

const MOON_SYNODIC = 29.53, DAY_SEC = 120, START_AGE = 0.12; // = moon-model MOON (kept in step by tests)

/** Low-pass the loaded night panorama (box halving → wrapped blur → smooth upscale) into a canvas. */
export function cleanPanorama(image: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !image.width || !image.height) return null;
  let src: CanvasImageSource = image;
  let sw = image.width, sh = image.height;
  for (const [w, h] of halvingChain(sw, sh)) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = true;
    g.drawImage(src, 0, 0, sw, sh, 0, 0, w, h);
    src = c; sw = w; sh = h;
  }
  const grid = src as HTMLCanvasElement;
  const gg = grid.getContext('2d');
  if (!gg) return null;
  const id = gg.getImageData(0, 0, sw, sh);
  let px: Uint8ClampedArray = id.data;
  for (let i = 0; i < NV.blurPasses; i++) px = blurWrap(px, sw, sh);
  id.data.set(px);
  gg.putImageData(id, 0, 0);
  const out = document.createElement('canvas');
  out.width = NV.out[0]; out.height = NV.out[1];
  const go = out.getContext('2d');
  if (!go) return null;
  go.imageSmoothingEnabled = true;
  go.imageSmoothingQuality = 'high';
  go.drawImage(grid, 0, 0, out.width, out.height);
  return out;
}

export function createNightVision(sky: SkyRig, search: string = typeof location !== 'undefined' ? location.search : '') {
  const off = nightvisionOff(search);
  const stats: NightVisionStats = { on: !off, age: 0, key: 1, amb: 1, sky: 1, pano: off ? 'off' : 'waiting' };
  const col = new THREE.Color();
  let forcedAge: number | null = null;
  let broken = false;
  if (typeof window !== 'undefined') (window as unknown as { __tfNightVision: unknown }).__tfNightVision = { stats, setAge: (a: number | null) => (forcedAge = a) };
  const cleanOnce = (): void => {
    if (stats.pano !== 'waiting') return;
    const tex = sky.uniforms.texNight?.value as THREE.Texture | null | undefined;
    if (!tex?.userData?.loaded) return;
    if ((tex as THREE.CompressedTexture).isCompressedTexture) { stats.pano = 'compressed'; return; }
    const img = tex.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    const isBitmap = typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap;
    const canvas = img ? cleanPanorama(img) : null;
    if (!canvas) { stats.pano = 'failed'; return; }
    tex.source = new THREE.TextureSource(canvas);
    if (isBitmap) tex.flipY = false; // three uploaded the bitmap unflipped: keep the same orientation
    tex.needsUpdate = true;
    stats.pano = `clean ${canvas.width}x${canvas.height}`;
  };
  return {
    stats,
    /** QA: pin the moon's age (0 new … .5 full); null = follow the clock */
    setAge(a: number | null) { forcedAge = a; },
    update(st: St) {
      if (off || broken) return;
      try {
        cleanOnce();
        const a0 = (st.simTime ?? 0) / DAY_SEC / MOON_SYNODIC + START_AGE;
        const age = forcedAge ?? a0 - Math.floor(a0);
        const m = moonlight(age, st.timeOfDay ?? 0.5, st.weather);
        stats.age = Math.round(age * 1000) / 1000;
        stats.key = Math.round(m.key * 100) / 100;
        stats.amb = Math.round(m.amb * 100) / 100;
        stats.sky = Math.round(m.sky * 100) / 100;
        if (m.k <= 0.001) return;
        sky.sun.intensity *= m.key;
        sky.hemi.intensity *= m.amb;
        sky.sun.color.lerp(col.setRGB(m.col[0], m.col[1], m.col[2], THREE.SRGBColorSpace), m.k);
        const w = sky.uniforms.wNight as { value: number } | undefined;
        if (w) w.value *= m.sky;
      } catch (err) {
        broken = true;
        console.warn('[nightvision] off:', err);
      }
    },
  };
}
