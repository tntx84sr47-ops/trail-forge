/**
 * GX-CLIMATE: wind-driven dome clouds + humidity aerial perspective.
 * 0 extra meshes, 0 extra lights. Uniforms are shared with the sky ShaderMaterial
 * (SKY_GLSL, also sampled by the lake reflection) and with live terrain / water.
 *
 * `?climate=0` and Low / software / battery saver leave every uniform at 0.
 * Does not touch GFX-2's CSS overlay blend.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
// windU also feeds ATMO lean via syncPhoneAtmo
import {
  climateEnabled,
  phoneCloud,
  phoneCloudShadow,
  phoneHaze,
  phoneWaterRain,
  type Weather,
} from './phone-climate-model.ts';
import { installPhoneAtmo, syncPhoneAtmo } from './phone-atmo.ts';
import { bindPhoneNight } from './phone-night.ts';
import { installPhoneWet } from './phone-wet.ts';
import { bindPhoneSkyfit } from './phone-skyfit.ts';

export const climateU = {
  on: { value: 0 },
  cloud: { value: 0 },
  haze: { value: 0 },
  shadow: { value: 0 },
  waterRain: { value: 0 },
  wind: windU.dir,
  time: fx.time,
};

let hazeInstalled = false;
let force: 'auto' | 'off' = 'auto';
let frozen = false;
let compiles = 0;

type ShaderArg = { uniforms: Record<string, unknown>; fragmentShader: string };

/** Humidity term on the existing FogExp2 chunk (distance only, not a screen wash). */
export function installPhoneHaze(): void {
  if (hazeInstalled) return;
  hazeInstalled = true;
  const pars = THREE.ShaderChunk.fog_pars_fragment;
  if (pars && !pars.includes('tfHumid')) {
    THREE.ShaderChunk.fog_pars_fragment = pars.replace(
      'uniform float tfHeightFog;',
      'uniform float tfHeightFog;\nuniform float tfHumid;',
    );
  }
  const frag = THREE.ShaderChunk.fog_fragment;
  if (frag && frag.includes('* tfValley') && !frag.includes('tfHumid')) {
    THREE.ShaderChunk.fog_fragment = frag.replace('* tfValley', '* tfValley * (1.0 + tfHumid)');
  }
  const proto = THREE.Material.prototype as unknown as {
    onBeforeCompile: (shader: ShaderArg, renderer?: unknown) => void;
  };
  const prev = proto.onBeforeCompile;
  proto.onBeforeCompile = function (this: THREE.Material, shader: ShaderArg, renderer?: unknown) {
    prev?.call(this, shader, renderer);
    if (!shader.fragmentShader.includes('tfHumid')) return;
    shader.uniforms.tfHumid = climateU.haze;
    compiles++;
  };
}

export function bindPhoneClimate(skyMat: THREE.ShaderMaterial): void {
  installPhoneHaze();
  installPhoneWet();
  installPhoneAtmo();
  skyMat.uniforms.tfSkyCloud = climateU.cloud;
  skyMat.uniforms.tfSkyWind = climateU.wind;
  skyMat.uniforms.tfSkyTime = climateU.time;
  bindPhoneSkyfit(skyMat);
  bindPhoneNight(skyMat);
  skyMat.needsUpdate = true;
}

export function bindWaterClimate(mat: THREE.ShaderMaterial): void {
  mat.uniforms.tfSkyCloud = climateU.cloud;
  mat.uniforms.tfSkyWind = climateU.wind;
  mat.uniforms.tfSkyTime = climateU.time;
  mat.uniforms.tfClimaRain = climateU.waterRain;
  bindPhoneSkyfit(mat);
  bindPhoneNight(mat);
}

export function syncPhoneClimate(
  q: 'low' | 'medium' | 'high' | 'ultra',
  weather: Weather,
  tod: number,
  wet: number,
  rain: number,
  search: string,
  soft = false,
): { cloud: number; haze: number; shadow: number; waterRain: number } {
  const on = force !== 'off' && climateEnabled(q, soft, search);
  const atmo = syncPhoneAtmo(q, soft, search, {
    weather,
    tod,
    wet,
    rain,
    near: rain > 0.02 ? Math.min(1, rain / 0.55) : 0,
    flash: fx.flash.value,
    windStr: windU.str.value,
  });
  if (!frozen) {
    climateU.on.value = on ? 1 : 0;
    climateU.cloud.value = Math.min(1, phoneCloud(q, soft, tod, weather, on) + atmo.cloudBoost * 0.4);
    climateU.haze.value = Math.min(
      0.7,
      phoneHaze(q, soft, tod, weather, wet, on) + atmo.mist * 0.22 + atmo.glow * 0.28,
    );
    climateU.shadow.value = phoneCloudShadow(q, soft, tod, weather, on);
    climateU.waterRain.value = phoneWaterRain(q, soft, rain, on);
  }
  return {
    cloud: climateU.cloud.value,
    haze: climateU.haze.value,
    shadow: climateU.shadow.value,
    waterRain: climateU.waterRain.value,
  };
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneClimate?: unknown }).__tfPhoneClimate = {
    read: () => ({
      on: climateU.on.value,
      cloud: climateU.cloud.value,
      haze: climateU.haze.value,
      shadow: climateU.shadow.value,
      waterRain: climateU.waterRain.value,
      compiles,
    }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      if (mode === 'off') {
        climateU.on.value = 0;
        climateU.cloud.value = 0;
        climateU.haze.value = 0;
        climateU.shadow.value = 0;
        climateU.waterRain.value = 0;
      }
    },
    freeze: () => {
      frozen = true;
    },
  };
}
