import * as THREE from 'three';
import { beltK, glowK, shadowTop, sunAz, sunSin, twilightDusk, twilightOff, washK } from './twilight-model';

/**
 * GFX-TWILIGHT (LIVEOPS) — the blue hour.
 * T1 `skyTwilightDusk` is called from sky.ts (one marked line): it carries the golden palette weight below the horizon, so
 *    sky, fog and fill light pass through blue twilight instead of snapping to night at tod 0.75 / 0.25.
 * T2/T3 `createTwilight`: one shell beyond the far horizon rings (depth-tested: hills and mountains stay in front) with the twilight wash (blue sky,
 *    lighter warm horizon, fewer stars) with the
 *    Earth's shadow and the pink Belt of Venus opposite the sun, and a warm afterglow arch over the sunset point.
 * `?twilight=0` = the sky exactly as before. `window.__tfTwilight` = stats.
 */

const OFF = typeof location !== 'undefined' && twilightOff(location.search);

/** sky.ts hook: the dusk weight with twilight (unchanged on Low graphics or with ?twilight=0). */
export function skyTwilightDusk(dusk: number, tod: number, fancy: boolean): number {
  return OFF || !fancy ? dusk : twilightDusk(dusk, tod);
}

const VERT = /* glsl */ `
uniform float uR;
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + vDir*uR, 1.);
}`;

const FRAG = /* glsl */ `
uniform vec2 uSun;      // sun azimuth direction (x, z)
uniform float uBelt, uTop, uGlow, uDepth, uWash;
varying vec3 vDir;
void main(){
  vec3 v = normalize(vDir);
  float h = v.y;
  vec2 hz = normalize(v.xz + 1e-5);
  float toSun = dot(hz, uSun);
  // T2 opposite the sun: the Earth's shadow (blue-grey, from the horizon to uTop) and the Belt of Venus above it
  float anti = smoothstep(-.1, .85, -toSun);
  float shadow = (1. - smoothstep(uTop - .02, uTop + .025, h))*smoothstep(-.03, .0, h);
  float belt = exp(-pow((h - uTop - .045)/.04, 2.));
  // T3 over the sunset point: a low warm arch, redder and lower as the sun sinks
  float sunward = smoothstep(.05, 1., toSun);
  float arch = exp(-max(h, 0.)/(.05 + .11*(1. - uDepth)))*smoothstep(-.03, .01, h)*pow(sunward, 1.6);
  vec3 cShadow = vec3(.27, .32, .46), cBelt = vec3(.95, .6, .66);
  vec3 cGlow = mix(vec3(1., .66, .34), vec3(.92, .32, .2), uDepth);
  float aS = shadow*anti*uBelt*.42;
  float aB = belt*anti*uBelt*.38;
  float aG = arch*uGlow*.55;
  // T1 the wash: deep blue overhead, lavender low, warm toward the sun; stars fade under it
  float hh = clamp(h, 0., 1.);
  vec3 cWash = mix(mix(vec3(.5, .47, .66), vec3(.98, .62, .4), pow(sunward, 1.3)*(1. - smoothstep(0., .35, hh))), vec3(.13, .2, .46), smoothstep(0., .55, hh));
  float aW = uWash*mix(.62, .36, smoothstep(0., .6, hh))*smoothstep(-.06, 0., h);
  float a = aW + aS + aB + aG;
  if (a < .004) discard;
  vec3 c = (cWash*aW + cShadow*aS + cBelt*aB + cGlow*aG)/a;
  gl_FragColor = vec4(c, min(a, .8));
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; wash: number; belt: number; glow: number; top: number };

export type Twilight = { stats: Stats; update(st: { timeOfDay?: number; weather?: string; quality?: string }): void };

export function createTwilight(scene: THREE.Scene): Twilight {
  const stats: Stats = { off: OFF, wash: 0, belt: 0, glow: 0, top: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfTwilight: Stats }).__tfTwilight = stats;
  if (OFF) return { stats, update() {} };
  const U = {
    uR: { value: 1540 },
    uWash: { value: 0 },
    uSun: { value: new THREE.Vector2(1, 0) },
    uBelt: { value: 0 },
    uTop: { value: 0.02 },
    uGlow: { value: 0 },
    uDepth: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.6), mat); // upper 108°: the bands sit low
  mesh.name = 'twilight-bands';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.renderOrder = -1; // right after the sky, before everything see-through
  mesh.raycast = () => {};
  mesh.onBeforeRender = (_r, _s, camera) => {
    const far = (camera as THREE.PerspectiveCamera).far ?? 1600;
    U.uR.value = Math.min(1540, far * 0.96);
  };
  scene.add(mesh);
  let broken = false;
  return {
    stats,
    update(st) {
      if (broken) return;
      try {
        const tod = st.timeOfDay ?? 0.5;
        const clear = (st.weather ?? 'clear') === 'clear' ? 1 : st.weather === 'fog' ? 0.3 : 0;
        const low = st.quality === 'low';
        const az = sunAz(tod);
        U.uSun.value.set(Math.cos(az), Math.sin(az));
        U.uBelt.value = beltK(tod) * clear;
        U.uGlow.value = glowK(tod) * clear;
        U.uWash.value = washK(tod) * clear;
        U.uTop.value = shadowTop(tod);
        U.uDepth.value = Math.min(1, Math.max(0, -sunSin(tod) / 0.2));
        mesh.visible = !low && (U.uBelt.value > 0.01 || U.uGlow.value > 0.01 || U.uWash.value > 0.01);
        stats.wash = Math.round(U.uWash.value * 100) / 100;
        stats.belt = Math.round(U.uBelt.value * 100) / 100;
        stats.glow = Math.round(U.uGlow.value * 100) / 100;
        stats.top = Math.round(U.uTop.value * 1000) / 1000;
      } catch (err) {
        broken = true;
        mesh.visible = false;
        console.warn('[twilight] disabled', err);
      }
    },
  };
}
