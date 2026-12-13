import * as THREE from 'three';
import { fx } from './fx.ts';
import { windAt } from './wind-model.ts';
import { phoneLeaf } from './phone-leaf-model.ts';
import { phoneDew } from './phone-dew-model.ts';

export { windAt, type WindState } from './wind-model.ts';

/**
 * One wind for the whole world: a slowly turning direction, a base strength from the game's wind value and the
 * weather, and gusts that roll through. Grass, reeds, bushes and tree crowns all read the same uniforms, so a gust
 * visibly travels across the meadow.
 */
export const windU = {
  dir: { value: new THREE.Vector2(1, 0) },
  str: { value: 0.3 },
  gust: { value: 0 },
  /** 0 switches the sway off (Low graphics, battery saver). */
  sway: { value: 1 },
  /** Up to four things that flatten the grass: xyz position, w radius (0 = unused). */
  tramp: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  /** Aim tunnel: xyz camera position, w 1 while a shooter aims. Grass, bushes and crowns on the line of the centre dot are cut away. */
  aim: { value: new THREE.Vector4(0, 0, 0, 0) },
  aimDir: { value: new THREE.Vector3(0, 0, 1) },
  /** Grass dither fade: start / end distance in metres. */
  fade: { value: new THREE.Vector2(60, 80) },
  /** World-space sun direction for leaf transmission (GX-LEAF). */
  sun: { value: new THREE.Vector3(0, 1, 0) },
  /** 0 = off. Peak scale of sun-through-leaf glow. */
  leaf: { value: 0 },
  /** 0 = off. Dawn dew on grass tips (GX-DEW). */
  dew: { value: 0 },
};

export function updateWind(t: number, base: number, weather: string, sway: boolean): void {
  if (windFrozen) {
    windU.sway.value = 0;
    return;
  }
  const w = windAt(t, base, weather);
  windU.dir.value.set(Math.cos(w.angle), Math.sin(w.angle));
  windU.str.value += (w.strength - windU.str.value) * 0.1;
  windU.gust.value += (w.gust - windU.gust.value) * 0.15;
  windU.sway.value = sway ? 1 : 0;
}

/** Slot 0..3; radius 0 clears it. */
export function setTrample(i: number, x: number, y: number, z: number, radius: number): void {
  windU.tramp.value[i]?.set(x, y, z, radius);
}

export function setAimTunnel(on: boolean, pos: THREE.Vector3, dir: THREE.Vector3): void {
  windU.aim.value.set(pos.x, pos.y, pos.z, on ? 1 : 0);
  windU.aimDir.value.copy(dir);
}

export function setGrassFade(start: number, end: number): void {
  windU.fade.value.set(start, end);
}

const leafSunTmp = new THREE.Vector3();
let leafForce: 'auto' | 'off' = 'auto';
let dewForce: 'auto' | 'off' = 'auto';
let windFrozen = false;
let dewFrozenTime: number | null = null;

/** GX-LEAF: sun-through-leaf on every applyWind material. `?leaf=0` and Low stay at 0. */
export function setLeafGlow(
  sun: THREE.Vector3,
  target: THREE.Vector3,
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  grade: { night: number; gold: number; gloom: number },
  search: string,
): void {
  leafSunTmp.copy(sun).sub(target);
  if (leafSunTmp.lengthSq() < 1e-6) leafSunTmp.set(0, 1, 0);
  else leafSunTmp.normalize();
  windU.sun.value.copy(leafSunTmp);
  const enabled = leafForce !== 'off' && !/[?&]leaf=0(?:&|$)/.test(search);
  windU.leaf.value = phoneLeaf(q, soft, grade, enabled);
}

/** GX-DEW: dawn dew on applyWind grass. `?dew=0` and Low stay at 0. */
export function setDew(
  tod: number,
  wet: number,
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
): void {
  if (dewFrozenTime !== null) fx.time.value = dewFrozenTime;
  const enabled = dewForce !== 'off' && !/[?&]dew=0(?:&|$)/.test(search);
  windU.dew.value = phoneDew(q, soft, tod, wet, enabled);
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfLeafGlow?: unknown }).__tfLeafGlow = {
    read: () => ({ leaf: windU.leaf.value, sunY: windU.sun.value.y }),
    force: (mode: 'auto' | 'off') => {
      leafForce = mode;
      if (mode === 'off') windU.leaf.value = 0;
    },
    freezeWind: () => {
      windFrozen = true;
      windU.sway.value = 0;
      windU.gust.value = 0;
    },
  };
  (window as unknown as { __tfDew?: unknown }).__tfDew = {
    read: () => ({ dew: windU.dew.value }),
    force: (mode: 'auto' | 'off') => {
      dewForce = mode;
      if (mode === 'off') windU.dew.value = 0;
    },
    freeze: () => {
      windFrozen = true;
      windU.sway.value = 0;
      windU.gust.value = 0;
      dewFrozenTime = fx.time.value;
    },
  };
}

const VERT_PARS = /* glsl */ `
  uniform vec2 tfWindDir;
  uniform float tfWindStr;
  uniform float tfWindGust;
  uniform float tfSway;
  uniform float tfTime;
  uniform vec4 tfTramp[4];
  varying vec3 vTfW;
  varying float vTfH;
  varying vec2 vTfI;
  varying vec3 vTfWorld;
  vec3 tfWindOffset(vec3 wp, float h) {
    float w = pow(clamp(h, 0.0, 1.0), 1.6);
    float ph = dot(wp.xz, tfWindDir) * 0.22 - tfTime * (1.1 + tfWindStr * 1.2);
    float wave = sin(ph) * 0.55 + sin(ph * 2.3 + wp.x * 0.07) * 0.22 + 0.4;
    float k = tfWindStr * (0.5 + 0.9 * tfWindGust) * tfSway * TF_AMP * w;
    vec3 o = vec3(tfWindDir.x, 0.0, tfWindDir.y) * wave * k;
    o.xz += vec2(-tfWindDir.y, tfWindDir.x) * sin(ph * 1.7 + 1.3) * 0.28 * k;
    #ifdef TF_TRAMPLE
    for (int i = 0; i < 4; i++) {
      vec4 t = tfTramp[i];
      if (t.w > 0.0) {
        vec2 d = wp.xz - t.xz;
        float dist = length(d);
        float f = (1.0 - smoothstep(t.w * 0.35, t.w, dist)) * (1.0 - smoothstep(1.2, 2.6, abs(wp.y - t.y)));
        o.xz += d / max(dist, 0.05) * f * 0.42 * w;
        o.y -= f * 0.3 * w * TF_H;
      }
    }
    #endif
    return o;
  }
`;

const FRAG_PARS = /* glsl */ `
  uniform vec2 tfFade;
  uniform vec4 tfAim;
  uniform vec3 tfAimDir;
  uniform vec3 tfLeafSun;
  uniform float tfLeaf;
  uniform float tfLeafRain;
  uniform float tfDew;
  varying vec3 vTfWorld;
  varying vec3 vTfW;
  varying float vTfH;
  varying vec2 vTfI;
  float tfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float tfNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(tfHash(i), tfHash(i + vec2(1.0, 0.0)), f.x), mix(tfHash(i + vec2(0.0, 1.0)), tfHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

export interface WindOpts {
  /** Height (local units) at which the sway reaches full strength. */
  height: number;
  /** Peak displacement in metres at full wind. */
  amp: number;
  /** Move the whole piece at full strength (a reed tip riding on a swaying stem). */
  flat?: boolean;
  /** Grass: colour variation, light tips, dither fade and trampling. */
  grass?: boolean;
  /** Skip sun-through-leaf (rocks / dead wood). Default on. */
  leaf?: boolean;
}

/** Adds the shared wind (and for grass the extras) to a lit material. Works for instanced and plain meshes. */
export function applyWind(mat: THREE.Material, opts: WindOpts): void {
  const leafOn = opts.leaf !== false;
  const key = `tfwind-${opts.grass ? 'g' : 'f'}${opts.flat ? 'F' : ''}${leafOn ? 'L' : ''}-${opts.height}-${opts.amp}`;
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (shader) => {
    // keep the global height-fog hook that a per-material onBeforeCompile would otherwise replace
    THREE.Material.prototype.onBeforeCompile.call(mat, shader, undefined as never);
    const u = shader.uniforms;
    u.tfWindDir = windU.dir;
    u.tfWindStr = windU.str;
    u.tfWindGust = windU.gust;
    u.tfSway = windU.sway;
    u.tfTime = fx.time;
    u.tfTramp = windU.tramp;
    u.tfFade = windU.fade;
    u.tfAim = windU.aim;
    u.tfAimDir = windU.aimDir;
    u.tfLeafSun = windU.sun;
    u.tfLeaf = windU.leaf;
    u.tfLeafRain = fx.rain;
    u.tfDew = windU.dew;
    const defs = `#define TF_AMP ${opts.amp.toFixed(3)}\n#define TF_H ${opts.height.toFixed(3)}\n${opts.grass ? '#define TF_TRAMPLE\n#define TF_GRASS\n' : ''}${opts.flat ? '#define TF_FLAT\n' : ''}${leafOn ? '#define TF_LEAF\n' : ''}`;
    shader.vertexShader = defs + shader.vertexShader;
    shader.fragmentShader = defs + shader.fragmentShader;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_BATCHING
          mvPosition = batchingMatrix * mvPosition;
        #endif
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          vTfI = instanceMatrix[3].xz;
        #else
          vTfI = vec2(0.0);
        #endif
        #ifdef TF_FLAT
          vTfH = 1.0;
        #else
          vTfH = position.y / TF_H;
        #endif
        vTfW = mvPosition.xyz;
        mvPosition.xyz += tfWindOffset(mvPosition.xyz, vTfH);
        vTfWorld = (modelMatrix * vec4(mvPosition.xyz, 1.0)).xyz;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (tfAim.w > 0.5) {
          vec3 q = vTfWorld - tfAim.xyz;
          float al = dot(q, tfAimDir);
          if (al > 0.0 && al < 70.0 && length(q - tfAimDir * al) < 0.45 + al * 0.025) discard;
        }`,
      );
    if (opts.grass) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            float fadeA = 1.0 - smoothstep(tfFade.x, tfFade.y, vFogDepth);
            float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (ign > fadeA) discard;
            float hv = tfHash(floor(vTfI * 2.3));
            float patch0 = tfNoise(vTfW.xz * 0.021) * 0.65 + tfNoise(vTfW.xz * 0.07) * 0.35;
            vec3 lush = vec3(0.8, 1.08, 0.72);
            vec3 dry = vec3(1.2, 1.05, 0.62);
            vec3 tint = mix(lush, dry, smoothstep(0.25, 0.8, patch0));
            tint *= 0.86 + 0.3 * hv;
            float tip = clamp(vTfH, 0.0, 1.0);
            vec3 tipCol = vec3(1.28, 1.2, 0.72);
            diffuseColor.rgb *= tint * mix(0.55, 1.0, smoothstep(0.0, 0.7, tip));
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * tipCol, smoothstep(0.55, 1.0, tip) * 0.55);
            float dewK = tfDew * smoothstep(0.28, 0.9, tip);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.82, 0.92, 1.05), dewK * 0.7);
          }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.28, tfDew * smoothstep(0.28, 0.9, vTfH));`,
        );
    }
    if (leafOn) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #ifdef TF_LEAF
        {
          vec3 leafLight = normalize((viewMatrix * vec4(tfLeafSun, 0.0)).xyz);
          float backlight = pow(max(0.0, -dot(normalize(vViewPosition), leafLight)), 2.0);
          float thin = smoothstep(0.08, 0.55, vTfH);
          float scatter = mix(0.28, 1.0, backlight);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 1.22, 0.4)
            * (tfLeaf * scatter * thin * (1.0 - 0.45 * tfLeafRain));
          float dewSpark = tfDew * smoothstep(0.4, 1.0, vTfH);
          float skyHit = pow(max(0.0, normalize(vViewPosition).y), 5.0);
          totalEmissiveRadiance += vec3(0.62, 0.78, 1.0) * dewSpark * (0.18 + 0.55 * skyHit);
        }
        #endif
        `,
      );
    }
  };
  mat.needsUpdate = true;
}
