/**
 * GX-ATMO: slanted rain density, camera lens drops, soft ground splash,
 * morning height mist over valleys/lakes, storm cloud flash, smooth weather blend.
 * No new render passes. Does not touch vegetation / forest.
 *
 * Hooks from bindPhoneClimate + WeatherFx.update (0 new main.ts).
 * `?atmo=0` / Low / software leave everything off.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import {
  ATMO_EXTRA,
  atmoBlendApproach,
  atmoBlendTarget,
  atmoCamDrops,
  atmoCloudBoost,
  atmoEnabled,
  atmoGroundSplash,
  atmoMorningMist,
  atmoRainDensity,
  atmoRainLean,
  atmoRainTarget,
  atmoStormGlow,
  type AtmoBlend,
  type Weather,
} from './phone-atmo-model.ts';
import { windU } from './wind.ts';

export { atmoThunderDelay, atmoThunderGain } from './phone-atmo-model.ts';

export const atmoU = {
  on: { value: 0 },
  mist: { value: 0 },
  splash: { value: 0 },
  drops: { value: 0 },
  glow: { value: 0 },
  lean: { value: 1 },
  density: { value: 0 },
  cloudBoost: { value: 0 },
};

let force: 'auto' | 'off' = 'auto';
let budgetOff = false;
let frozen = false;
let mistInstalled = false;

/** GX-BUDGET: shed ATMO splash / lens (mist ALU can stay via climate). */
export function setAtmoBudgetOff(off: boolean): void {
  budgetOff = off;
  if (off) {
    atmoU.on.value = 0;
    atmoU.splash.value = 0;
    atmoU.drops.value = 0;
    if (splashMesh) splashMesh.visible = false;
  }
}
let dropsEl: HTMLDivElement | null = null;
let splashMesh: THREE.Mesh | null = null;
let weatherGroup: THREE.Group | null = null;
let blend: AtmoBlend = { clear: 1, cloudy: 0.12, rain: 0, after: 0 };
let lastTod = 0.48;
let patches = 0;

const splashU = {
  uCam: { value: new THREE.Vector3() },
  uTime: fx.time,
  uOn: atmoU.splash,
  uWind: windU.dir,
};

const SPLASH_VERT = /* glsl */ `
  uniform vec3 uCam;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = vec3(uCam.x, uCam.y - 0.98, uCam.z) + vec3(position.x * 5.5, 0.0, position.z * 5.5);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const SPLASH_FRAG = /* glsl */ `
  uniform float uOn;
  uniform float uTime;
  uniform vec2 uWind;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float edge = smoothstep(1.0, 0.35, r);
    float rip = sin(r * 22.0 - uTime * 4.2 + dot(p, uWind) * 4.0) * 0.08;
    float a = edge * (0.14 + 0.1 * rip) * uOn;
    if (a < 0.012) discard;
    gl_FragColor = vec4(0.72, 0.82, 0.88, a);
  }
`;

/** Deepen existing R5 height fog for morning valley / lake mist (ALU only). */
export function installPhoneAtmoMist(): void {
  if (mistInstalled) return;
  mistInstalled = true;
  const pars = THREE.ShaderChunk.fog_pars_fragment;
  if (pars && !pars.includes('tfAtmoMist')) {
    THREE.ShaderChunk.fog_pars_fragment = pars.replace(
      'uniform float tfHeightFog;',
      'uniform float tfHeightFog;\nuniform float tfAtmoMist;',
    );
  }
  const frag = THREE.ShaderChunk.fog_fragment;
  if (frag && frag.includes('tfValley') && !frag.includes('tfAtmoMist')) {
    THREE.ShaderChunk.fog_fragment = frag
      .replace(
        'float tfValley = 1.0 + tfHeightFog * 1.3 * exp(-max(vFogH - 5.0, 0.0) * 0.085);',
        `float tfValley = 1.0 + tfHeightFog * 1.3 * exp(-max(vFogH - 5.0, 0.0) * 0.085);
    float tfAtmoValley = 1.0 + tfAtmoMist * 1.55 * exp(-max(vFogH - 3.5, 0.0) * 0.11) * (0.85 + 0.15 * sin(vFogDepth * 0.04));
    tfValley *= tfAtmoValley;`,
      )
      .replace(
        'vec3 tfFog = mix(fogColor, fogColor * vec3(0.84, 0.94, 1.1), tfHeightFog * smoothstep(10.0, 42.0, vFogH));',
        `vec3 tfFog = mix(fogColor, fogColor * vec3(0.84, 0.94, 1.1), tfHeightFog * smoothstep(10.0, 42.0, vFogH));
    tfFog = mix(tfFog, tfFog * vec3(0.90, 0.96, 1.08), tfAtmoMist * (1.0 - smoothstep(4.0, 28.0, vFogH)));`,
      );
  }
  const proto = THREE.Material.prototype as unknown as {
    onBeforeCompile: (shader: { uniforms: Record<string, unknown>; fragmentShader: string }, renderer?: unknown) => void;
  };
  const prev = proto.onBeforeCompile;
  proto.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
    prev?.call(this, shader, renderer);
    if (!shader.fragmentShader.includes('tfAtmoMist')) return;
    shader.uniforms.tfAtmoMist = atmoU.mist;
    patches++;
  };
}

function ensureDropsEl(): HTMLDivElement {
  if (dropsEl) return dropsEl;
  dropsEl = document.createElement('div');
  dropsEl.id = 'tf-atmo-drops';
  dropsEl.setAttribute('aria-hidden', 'true');
  dropsEl.style.cssText =
    'position:absolute;inset:0;pointer-events:none;z-index:3;display:none;mix-blend-mode:screen;opacity:0;' +
    'background:' +
    'radial-gradient(circle at 18% 22%,rgba(220,235,255,.55) 0 1.2px,transparent 2.2px),' +
    'radial-gradient(circle at 62% 18%,rgba(220,235,255,.5) 0 1px,transparent 2px),' +
    'radial-gradient(circle at 78% 40%,rgba(220,235,255,.45) 0 1.4px,transparent 2.4px),' +
    'radial-gradient(circle at 34% 58%,rgba(220,235,255,.4) 0 1.1px,transparent 2.1px),' +
    'radial-gradient(circle at 88% 70%,rgba(220,235,255,.48) 0 1.3px,transparent 2.3px),' +
    'radial-gradient(circle at 12% 76%,rgba(220,235,255,.42) 0 1px,transparent 2px),' +
    'radial-gradient(circle at 48% 84%,rgba(220,235,255,.5) 0 1.2px,transparent 2.2px),' +
    'linear-gradient(180deg,rgba(180,200,220,.06),transparent 35%,transparent 70%,rgba(160,180,200,.05));';
  const canvas = document.querySelector('canvas');
  if (canvas?.parentElement) canvas.parentElement.appendChild(dropsEl);
  else document.body.appendChild(dropsEl);
  return dropsEl;
}

function updateDrops(amount: number): void {
  if (typeof document === 'undefined') return;
  const el = ensureDropsEl();
  if (amount < 0.04) {
    el.style.display = 'none';
    el.style.opacity = '0';
    return;
  }
  el.style.display = 'block';
  el.style.opacity = String(Math.min(0.72, 0.18 + amount * 0.55));
}

function ensureSplash(group: THREE.Group): void {
  if (splashMesh) {
    if (splashMesh.parent !== group) group.add(splashMesh);
    return;
  }
  splashMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: splashU,
      vertexShader: SPLASH_VERT,
      fragmentShader: SPLASH_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  splashMesh.name = 'tf-atmo-splash';
  splashMesh.frustumCulled = false;
  splashMesh.renderOrder = 5;
  splashMesh.visible = false;
  group.add(splashMesh);
  weatherGroup = group;
}

export function installPhoneAtmo(group?: THREE.Group | null): void {
  installPhoneAtmoMist();
  if (group) ensureSplash(group);
}

export type AtmoSyncOpts = {
  weather: Weather;
  /** Omit / NaN to keep the last tod from climate sync. */
  tod?: number;
  wet: number;
  rain: number;
  near: number;
  flash: number;
  windStr: number;
  cam?: THREE.Vector3 | null;
  group?: THREE.Group | null;
};

export function syncPhoneAtmo(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  opts: AtmoSyncOpts,
  dt = 1 / 30,
): {
  rainTarget: number;
  lean: number;
  density: number;
  mist: number;
  drops: number;
  splash: number;
  glow: number;
  cloudBoost: number;
  blend: AtmoBlend;
} {
  if (opts.group) installPhoneAtmo(opts.group);
  else installPhoneAtmoMist();

  if (opts.tod !== undefined && Number.isFinite(opts.tod)) lastTod = opts.tod;
  const tod = lastTod;
  const gate = force !== 'off' && !budgetOff && atmoEnabled(q, soft, search);
  if (!frozen) {
    const tgt = atmoBlendTarget(opts.weather, opts.wet);
    blend = atmoBlendApproach(blend, tgt, dt, gate);
    const mist = atmoMorningMist(tod, opts.weather, gate);
    // Light vertical drift so lake mist feels alive without a new pass.
    const breathe = 0.92 + 0.08 * Math.sin(fx.time.value * 0.35);
    atmoU.on.value = gate ? 1 : 0;
    atmoU.mist.value = mist * breathe;
    atmoU.lean.value = atmoRainLean(opts.windStr, opts.weather, gate);
    atmoU.density.value = atmoRainDensity(opts.rain, opts.weather, gate);
    atmoU.drops.value = atmoCamDrops(opts.rain, opts.near, gate);
    atmoU.splash.value = atmoGroundSplash(opts.rain, opts.near, gate);
    atmoU.glow.value = atmoStormGlow(opts.flash, opts.weather, gate);
    atmoU.cloudBoost.value = atmoCloudBoost(blend, gate);
  }

  updateDrops(atmoU.drops.value);

  if (splashMesh && opts.cam) {
    const on = atmoU.splash.value > 0.04;
    splashMesh.visible = on;
    if (on) splashU.uCam.value.copy(opts.cam);
  }

  return {
    rainTarget: gate ? atmoRainTarget(blend, opts.weather) : opts.weather === 'storm' ? 1 : opts.weather === 'rain' ? 0.65 : 0,
    lean: atmoU.lean.value,
    density: atmoU.density.value,
    mist: atmoU.mist.value,
    drops: atmoU.drops.value,
    splash: atmoU.splash.value,
    glow: atmoU.glow.value,
    cloudBoost: atmoU.cloudBoost.value,
    blend: { ...blend },
  };
}

export function atmoExtraDraws(): number {
  return splashMesh?.visible ? ATMO_EXTRA.draws : 0;
}

export function atmoExtraTris(): number {
  return splashMesh?.visible ? ATMO_EXTRA.tris : 0;
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneAtmo?: unknown }).__tfPhoneAtmo = {
    read: () => ({
      on: atmoU.on.value,
      mist: atmoU.mist.value,
      splash: atmoU.splash.value,
      drops: atmoU.drops.value,
      glow: atmoU.glow.value,
      lean: atmoU.lean.value,
      density: atmoU.density.value,
      cloudBoost: atmoU.cloudBoost.value,
      blend: { ...blend },
      patches,
      extraDraws: atmoExtraDraws(),
      extraTris: atmoExtraTris(),
      group: !!weatherGroup,
    }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      if (mode === 'off') {
        atmoU.on.value = 0;
        atmoU.mist.value = 0;
        atmoU.splash.value = 0;
        atmoU.drops.value = 0;
        atmoU.glow.value = 0;
        atmoU.lean.value = 1;
        atmoU.density.value = 0;
        atmoU.cloudBoost.value = 0;
        if (splashMesh) splashMesh.visible = false;
        updateDrops(0);
      }
    },
    set: (mist: number, drops: number, splash: number, density: number) => {
      atmoU.on.value = 1;
      atmoU.mist.value = mist;
      atmoU.drops.value = drops;
      atmoU.splash.value = splash;
      atmoU.density.value = density;
      atmoU.lean.value = 1.6;
      updateDrops(drops);
      if (splashMesh) splashMesh.visible = splash > 0.04;
    },
    freeze: () => {
      frozen = true;
    },
  };
}
