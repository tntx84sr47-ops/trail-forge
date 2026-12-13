/**
 * GX-SKYFIT: match ALU dome clouds to the painted panorama; cheap god rays in
 * SKY_GLSL (lake and terrain reflections share the same function).
 *
 * `?skyfit=0` and Low / software leave fit + shafts at 0 (old grey ALU stain).
 */
import * as THREE from 'three';
import {
  aluCloudDensity,
  panoCloudWeight,
  phoneShaft,
  skyfitEnabled,
} from './phone-skyfit-model.ts';

export const skyfitU = {
  fit: { value: 0 },
  shaft: { value: 0 },
  dens: { value: 0 },
};

let force: 'auto' | 'off' = 'auto';
let frozen = false;

export function bindPhoneSkyfit(mat: THREE.ShaderMaterial): void {
  mat.uniforms.tfSkyFit = skyfitU.fit;
  mat.uniforms.tfSkyShaft = skyfitU.shaft;
  mat.uniforms.tfSkyDens = skyfitU.dens;
}

export function syncPhoneSkyfit(
  q: 'low' | 'medium' | 'high' | 'ultra',
  tod: number,
  weather: 'clear' | 'rain' | 'storm' | 'fog',
  cloud: number,
  panoOn: number,
  wDawn: number,
  wSunset: number,
  wDay: number,
  wStorm: number,
  search: string,
  soft = false,
): { fit: number; shaft: number; dens: number } {
  const on = force !== 'off' && skyfitEnabled(q, soft, search);
  if (!frozen) {
    skyfitU.fit.value = on ? 1 : 0;
    skyfitU.shaft.value = phoneShaft(q, soft, tod, weather, on);
    const pano = panoCloudWeight(panoOn, wDawn, wSunset, wDay, wStorm);
    skyfitU.dens.value = aluCloudDensity(cloud, pano, skyfitU.fit.value);
  }
  return { fit: skyfitU.fit.value, shaft: skyfitU.shaft.value, dens: skyfitU.dens.value };
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneSkyfit?: unknown }).__tfPhoneSkyfit = {
    read: () => ({ fit: skyfitU.fit.value, shaft: skyfitU.shaft.value, dens: skyfitU.dens.value }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      if (mode === 'off') {
        skyfitU.fit.value = 0;
        skyfitU.shaft.value = 0;
        skyfitU.dens.value = 0;
      }
    },
    freeze: () => {
      frozen = true;
    },
  };
}
