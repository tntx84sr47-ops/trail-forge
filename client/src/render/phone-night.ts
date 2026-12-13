/**
 * GX-NIGHT: stars, milky way, moon phases + lake glitter path (via shared
 * tfSkyColor / FLOW3), cool moonlight fill, fireflies (1 Points draw),
 * dusk/dawn chirps. Does not edit SKYFIT ALU or vegetation.
 *
 * Hooks from bindPhoneClimate / sky.update (0 new main.ts). ?night=0 off.
 */
import * as THREE from 'three';
import { audioEngine } from '../audio/engine.ts';
import { SOUNDS, type SoundName } from '../audio/bank.ts';
import { fx } from './fx.ts';
import {
  NIGHT_EXTRA,
  fireflyAmount,
  moonPath,
  moonPhase,
  nightChirp,
  nightCool,
  nightEnabled,
  nightMilk,
  nightOwl,
  nightStars,
  twilightAmount,
  type Weather,
} from './phone-night-model.ts';

export const nightU = {
  star: { value: 0 },
  milk: { value: 0 },
  phase: { value: 0.6 },
  path: { value: 0 },
  cool: { value: 0 },
  flies: { value: 0 },
};

let force: 'auto' | 'off' = 'auto';
let budgetFliesOff = false;
let frozen = false;
let flyPoints: THREE.Points | null = null;

/** GX-BUDGET: shed fireflies only — stars/moon/cool stay. */
export function setNightFliesBudgetOff(off: boolean): void {
  budgetFliesOff = off;
  if (off) {
    nightU.flies.value = 0;
    if (flyPoints) flyPoints.visible = false;
  }
}
let chirpAt = 0;
let owlAt = 0;
const FLY_N = 64;

const FLY_VERT = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uOn;
  varying float vA;
  void main() {
    float wob = sin(uTime * (0.7 + aSeed * 1.4) + aSeed * 9.0);
    vec3 p = position;
    p.x += wob * 0.35;
    p.y += sin(uTime * (1.1 + aSeed) + aSeed * 4.0) * 0.45;
    p.z += cos(uTime * (0.9 + aSeed * 0.8) + aSeed * 3.0) * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float pulse = 0.35 + 0.65 * abs(sin(uTime * (2.5 + aSeed * 3.0) + aSeed * 6.28));
    vA = pulse * uOn;
    gl_PointSize = clamp(14.0 * (0.6 + 0.4 * pulse) * 180.0 / max(1.0, -mv.z), 2.0, 28.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const FLY_FRAG = /* glsl */ `
  varying float vA;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    float a = (1.0 - smoothstep(0.15, 1.0, r)) * vA;
    if (a < 0.02) discard;
    gl_FragColor = vec4(0.75, 0.95, 0.35, a);
  }
`;

export function bindPhoneNight(mat: THREE.ShaderMaterial): void {
  mat.uniforms.tfNightStar = nightU.star;
  mat.uniforms.tfNightMilk = nightU.milk;
  mat.uniforms.tfMoonPhase = nightU.phase;
  mat.uniforms.tfMoonPath = nightU.path;
}

function ensureFireflies(parent: THREE.Object3D): void {
  if (flyPoints) {
    if (flyPoints.parent !== parent) parent.add(flyPoints);
    return;
  }
  const pos = new Float32Array(FLY_N * 3);
  const seeds = new Float32Array(FLY_N);
  for (let i = 0; i < FLY_N; i++) {
    const ang = (i / FLY_N) * Math.PI * 2;
    const rad = 2 + (i % 7) * 1.1;
    pos[i * 3] = Math.cos(ang) * rad;
    pos[i * 3 + 1] = 0.4 + (i % 5) * 0.35;
    pos[i * 3 + 2] = Math.sin(ang) * rad;
    seeds[i] = i / FLY_N;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: fx.time, uOn: nightU.flies },
    vertexShader: FLY_VERT,
    fragmentShader: FLY_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  flyPoints = new THREE.Points(geo, mat);
  flyPoints.name = 'tf-night-fireflies';
  flyPoints.frustumCulled = false;
  flyPoints.renderOrder = 6;
  flyPoints.visible = false;
  parent.add(flyPoints);
}

function placeFireflies(cam: THREE.Vector3, nearWater: boolean): void {
  if (!flyPoints) return;
  // Prefer slightly toward water / meadow: offset in front of camera.
  const forward = new THREE.Vector3(0, 0, -1);
  // Cam-relative ring; y sits just above ground estimate.
  flyPoints.position.set(cam.x, cam.y - 0.9, cam.z);
  if (nearWater) flyPoints.position.y -= 0.15;
  void forward;
}

function tickAudio(tod: number, weather: Weather, on: boolean, cam: THREE.Vector3 | null): void {
  if (!on || !cam) return;
  const now = fx.time.value;
  if (nightChirp(tod, weather, on) && now >= chirpAt) {
    chirpAt = now + 1.6 + Math.random() * 2.2;
    const name: SoundName = 'animal-cricket' in SOUNDS ? 'animal-cricket' : 'animal-frog';
    audioEngine.play(name, { x: cam.x + (Math.random() - 0.5) * 8, y: cam.y, z: cam.z + (Math.random() - 0.5) * 8 }, 0.22);
  }
  if (nightOwl(tod, weather, on) && now >= owlAt) {
    owlAt = now + 14 + Math.random() * 18;
    const name: SoundName = 'animal-owl' in SOUNDS ? 'animal-owl' : 'animal-wolf';
    audioEngine.play(name, { x: cam.x + 20, y: cam.y + 4, z: cam.z - 18 }, 0.28);
  }
}

/** Cool moon fill for GX-LIGHT shared uniforms (called after syncPhoneLight). */
export function applyNightLight(u: {
  wrap: { value: number };
  rim: { value: number };
  warm: { value: number };
  sky: { value: THREE.Color };
}): void {
  const cool = nightU.cool.value;
  if (cool < 0.02) return;
  u.wrap.value = Math.max(u.wrap.value, 0.22 + cool * 0.38);
  u.rim.value = Math.max(u.rim.value, cool * 0.18);
  u.warm.value = Math.min(u.warm.value, Math.max(0, 0.35 - cool * 0.4));
  u.sky.value.lerp(new THREE.Color(0x9db6f4), cool * 0.55);
}

/** Extra flicker for GX-FIRE when night is on. */
export function nightFireFlick(base: number): number {
  if (nightU.cool.value < 0.05) return base;
  return base * (0.82 + 0.18 * Math.sin(fx.time.value * 9.5) * Math.sin(fx.time.value * 3.7));
}

export function syncPhoneNight(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  search: string,
  opts: {
    tod: number;
    weather: Weather;
    cam?: THREE.Vector3 | null;
    scene?: THREE.Object3D | null;
    nearWater?: boolean;
    dayIndex?: number;
  },
): {
  star: number;
  milk: number;
  phase: number;
  path: number;
  cool: number;
  flies: number;
  twilight: number;
} {
  if (opts.scene) ensureFireflies(opts.scene);
  const gate = force !== 'off' && nightEnabled(q, soft, search);
  if (!frozen) {
    const phase = moonPhase(opts.dayIndex ?? 0);
    nightU.star.value = nightStars(opts.tod, opts.weather, gate);
    nightU.milk.value = nightMilk(opts.tod, opts.weather, gate);
    nightU.phase.value = gate ? phase : 0;
    nightU.path.value = moonPath(opts.tod, opts.weather, phase, gate);
    nightU.cool.value = nightCool(opts.tod, gate);
    nightU.flies.value = budgetFliesOff ? 0 : fireflyAmount(opts.tod, opts.weather, gate);
  }
  if (flyPoints && opts.cam) {
    const on = !budgetFliesOff && nightU.flies.value > 0.04;
    flyPoints.visible = on;
    if (on) placeFireflies(opts.cam, !!opts.nearWater);
  }
  tickAudio(opts.tod, opts.weather, gate && !frozen, opts.cam ?? null);
  return {
    star: nightU.star.value,
    milk: nightU.milk.value,
    phase: nightU.phase.value,
    path: nightU.path.value,
    cool: nightU.cool.value,
    flies: nightU.flies.value,
    twilight: twilightAmount(opts.tod),
  };
}

export function nightExtraDraws(): number {
  return flyPoints?.visible ? NIGHT_EXTRA.draws : 0;
}

export function nightExtraTris(): number {
  return flyPoints?.visible ? NIGHT_EXTRA.tris : 0;
}

if (typeof window !== 'undefined') {
  (window as unknown as { __tfPhoneNight?: unknown }).__tfPhoneNight = {
    read: () => ({
      star: nightU.star.value,
      milk: nightU.milk.value,
      phase: nightU.phase.value,
      path: nightU.path.value,
      cool: nightU.cool.value,
      flies: nightU.flies.value,
      extraDraws: nightExtraDraws(),
      extraTris: nightExtraTris(),
    }),
    force: (mode: 'auto' | 'off') => {
      force = mode;
      if (mode === 'off') {
        nightU.star.value = 0;
        nightU.milk.value = 0;
        nightU.phase.value = 0;
        nightU.path.value = 0;
        nightU.cool.value = 0;
        nightU.flies.value = 0;
        if (flyPoints) flyPoints.visible = false;
      }
    },
    set: (star: number, path: number, cool: number, flies: number) => {
      nightU.star.value = star;
      nightU.milk.value = star * 0.8;
      nightU.phase.value = 0.62;
      nightU.path.value = path;
      nightU.cool.value = cool;
      nightU.flies.value = flies;
      if (flyPoints) flyPoints.visible = flies > 0.04;
    },
    freeze: () => {
      frozen = true;
    },
  };
}
