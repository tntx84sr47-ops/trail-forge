import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { MIRAGE, type Season, type Weather, antiK, mirageK, mirageSeg, raysK, sunDir, sunraysOff } from './sunrays-model';
import { sunSin } from './twilight-model';

/**
 * GFX-SUNRAYS (LIVEOPS) — K1 crepuscular rays fanning from the low sun, K2 the antisolar rays converging opposite it
 * (one sky shell beyond the far mountain rings, depth-tested), K3 the mirage band on the far flat horizon on hot dry
 * afternoons (a ring 420 m out laid on the sampled ground, depth-tested, so nearer ground stays in front).
 * At most 2 draws, each only while it has something to show; 0 lights; nothing on Low. `?sunrays=0` off;
 * `window.__tfSunrays` = {stats, force({rays?, mirage?})}.
 */

const RAY_VERT = /* glsl */ `
uniform float uR;
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + vDir*uR, 1.);
}`;

const RAY_FRAG = /* glsl */ `
uniform vec3 uSun, uWarm;
uniform float uK, uAnti, uSeed, uT;
varying vec3 vDir;
float h1(float k){ float v = sin((k + uSeed*17.3)*127.1)*43758.5453; return fract(v); }
float n1(float x){ float i = floor(x), f = fract(x); float u = f*f*(3. - 2.*f); return mix(h1(i), h1(i + 1.), u); }
float pattern(float b){ float v = n1(b*7.)*.65 + n1(b*19.)*.35; return clamp((v - .5)*2.4, -1., 1.); }
void main(){
  vec3 v = normalize(vDir);
  vec3 s = normalize(uSun);
  vec3 e1 = normalize(cross(vec3(0., 1., 0.), s));
  vec3 e2 = cross(s, e1);
  // the bearing round the sun: constant along each ray (a great circle through the sun and the antisolar point)
  float b = atan(dot(v, e2), dot(v, e1)) + uT*.004;
  float p = pattern(b);
  float th = acos(clamp(dot(v, s), -1., 1.));
  float up = smoothstep(-.01, .03, v.y);
  float sunSide = smoothstep(.05, .2, th)*(1. - smoothstep(.55, 1.45, th))*(1. - smoothstep(.3, .75, v.y));
  float antiSide = smoothstep(.06, .25, 3.14159 - th)*(1. - smoothstep(.35, 1.05, 3.14159 - th))*(1. - smoothstep(.12, .4, v.y))*uAnti;
  float k = (sunSide*uK + antiSide)*up;
  float aL = max(p, 0.)*k*.26;
  float aS = max(-p, 0.)*k*.2;
  float a = aL + aS;
  if (a < .003) discard;
  vec3 c = (uWarm*aL + vec3(.3, .34, .48)*aS)/a;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

const MIR_VERT = /* glsl */ `
attribute float aK;
attribute float aV;
attribute float aAz;
varying float vK, vV, vAz;
void main(){
  vK = aK; vV = aV; vAz = aAz;
  gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.);
}`;

const MIR_FRAG = /* glsl */ `
uniform vec3 uSky;
uniform float uK, uT;
varying float vK, vV, vAz;
float h1(float k){ return fract(sin(k*91.7)*43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); float u = f*f*(3. - 2.*f); return mix(h1(i), h1(i + 1.), u); }
void main(){
  // pools of «water» along the horizon, their edges and top quivering in the hot air
  float pools = smoothstep(.35, .6, n1(vAz*14. + uT*.05));
  float top = .55 + .25*n1(vAz*90. + uT*1.7) + .08*sin(vAz*700. + uT*9.);
  float shape = smoothstep(.0, .18, vV)*(1. - smoothstep(top - .15, top, vV));
  float quiver = .8 + .2*sin(vV*40. - uT*11. + vAz*300.);
  float a = vK*uK*pools*shape*quiver*.9;
  if (a < .01) discard;
  vec3 c = mix(uSky, vec3(.62, .78, .93), .4)*(1.08 + .1*sin(vV*25. + uT*6.)) + .03; // the low sky, bent down: bluish «water»
  gl_FragColor = vec4(min(c, vec3(1.)), a);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; rays: number; anti: number; mirage: number; mirageSegs: number };
type Force = { rays?: number; mirage?: number } | null;

export type Sunrays = {
  stats: Stats;
  update(now: number, camera: THREE.Camera, heightAt: (x: number, z: number) => number, st: GameState): void;
};

export function createSunrays(scene: THREE.Scene): Sunrays {
  const off = typeof location !== 'undefined' && sunraysOff(location.search);
  const stats: Stats = { off, rays: 0, anti: 0, mirage: 0, mirageSegs: 0 };
  let forced: Force = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfSunrays: unknown }).__tfSunrays = { stats, force: (f: Force) => (forced = f) };
  if (off) return { stats, update() {} };

  // K1/K2 the sky shell (upper 100°)
  const RU = { uR: { value: 1540 }, uSun: { value: new THREE.Vector3(1, 0.1, 0) }, uWarm: { value: new THREE.Color(1, 0.82, 0.58) }, uK: { value: 0 }, uAnti: { value: 0 }, uSeed: { value: 1 }, uT: { value: 0 } };
  const rayMat = new THREE.ShaderMaterial({ uniforms: RU, vertexShader: RAY_VERT, fragmentShader: RAY_FRAG, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false });
  const rays = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), rayMat);
  rays.name = 'sunrays';
  rays.frustumCulled = false;
  rays.castShadow = rays.receiveShadow = false;
  rays.visible = false;
  rays.renderOrder = -1;
  rays.raycast = () => {};
  rays.onBeforeRender = (_r, _s, cam) => {
    RU.uR.value = Math.min(1540, ((cam as THREE.PerspectiveCamera).far ?? 1600) * 0.96);
  };
  scene.add(rays);

  // K3 the mirage ring: segs quads, 2 vertices top/bottom per column (positions rebuilt as the camera moves)
  const N = MIRAGE.segs;
  const pos = new Float32Array((N + 1) * 2 * 3);
  const aK = new Float32Array((N + 1) * 2);
  const aV = new Float32Array((N + 1) * 2);
  const aAz = new Float32Array((N + 1) * 2);
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    aV[i * 2] = 0;
    aV[i * 2 + 1] = 1;
    aAz[i * 2] = aAz[i * 2 + 1] = i / N;
    if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const mg = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const kAttr = new THREE.BufferAttribute(aK, 1).setUsage(THREE.DynamicDrawUsage);
  mg.setAttribute('position', posAttr);
  mg.setAttribute('aK', kAttr);
  mg.setAttribute('aV', new THREE.BufferAttribute(aV, 1));
  mg.setAttribute('aAz', new THREE.BufferAttribute(aAz, 1));
  mg.setIndex(idx);
  const MU = { uSky: { value: new THREE.Color(0.8, 0.85, 0.9) }, uK: { value: 0 }, uT: { value: 0 } };
  const mirMat = new THREE.ShaderMaterial({ uniforms: MU, vertexShader: MIR_VERT, fragmentShader: MIR_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mirage = new THREE.Mesh(mg, mirMat);
  mirage.name = 'sunrays-mirage';
  mirage.frustumCulled = false;
  mirage.castShadow = mirage.receiveShadow = false;
  mirage.visible = false;
  mirage.raycast = () => {};
  scene.add(mirage);

  let ringAt = { x: 1e9, z: 1e9 };
  let segsOn = 0;
  let broken = false;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  const buildRing = (cx: number, cz: number, heightAt: (x: number, z: number) => number) => {
    const h0 = heightAt(cx, cz);
    segsOn = 0;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const x = cx + ca * MIRAGE.dist, z = cz + sa * MIRAGE.dist;
      const h = heightAt(x, z);
      let lo = h, hi = h;
      for (const d of [-25, 25]) {
        const hx = heightAt(cx + ca * (MIRAGE.dist + d), cz + sa * (MIRAGE.dist + d));
        const hs = heightAt(x - sa * d, z + ca * d);
        lo = Math.min(lo, hx, hs);
        hi = Math.max(hi, hx, hs);
      }
      const k = mirageSeg(h, h0, hi - lo);
      aK[i * 2] = aK[i * 2 + 1] = k;
      if (k > 0.05 && i < N) segsOn++;
      pos.set([x, h - 0.6, z], i * 6);
      pos.set([x, h + MIRAGE.top, z], i * 6 + 3);
    }
    posAttr.needsUpdate = true;
    kAttr.needsUpdate = true;
    ringAt = { x: cx, z: cz };
  };

  return {
    stats,
    update(now, camera, heightAt, st) {
      if (broken) return;
      try {
        const t = (now - t0) / 1000;
        const tod = st.timeOfDay ?? 0.5;
        const weather = (st.weather ?? 'clear') as Weather;
        const season = (st.season ?? 'wet') as Season;
        const low = st.quality === 'low';
        let kR = raysK(tod, weather), kA = antiK(tod, weather), kM = mirageK(tod, weather, season);
        if (forced?.rays !== undefined) { kR = forced.rays; kA = forced.rays * 0.5; }
        if (forced?.mirage !== undefined) kM = forced.mirage;
        if (low) kR = kA = kM = 0;
        stats.rays = Math.round(kR * 100) / 100;
        stats.anti = Math.round(kA * 100) / 100;
        stats.mirage = Math.round(kM * 100) / 100;
        rays.visible = kR > 0.01 || kA > 0.01;
        if (rays.visible) {
          const d = sunDir(tod);
          RU.uSun.value.set(d[0], d[1], d[2]);
          RU.uK.value = kR;
          RU.uAnti.value = kA;
          RU.uT.value = t;
          RU.uSeed.value = 1 + Math.floor(((st as { day?: number }).day ?? 0) % 97);
          const depth = Math.min(1, Math.max(0, -sunSin(tod) / 0.12));
          RU.uWarm.value.setRGB(1, 0.84 - 0.24 * depth, 0.6 - 0.22 * depth);
        }
        const cam = camera.position;
        if (kM > 0.01) {
          if (Math.hypot(cam.x - ringAt.x, cam.z - ringAt.z) > 15) buildRing(cam.x, cam.z, heightAt);
          MU.uK.value = kM;
          MU.uT.value = t;
          const fog = scene.fog as THREE.FogExp2 | null;
          if (fog) MU.uSky.value.copy(fog.color);
        }
        stats.mirageSegs = segsOn;
        mirage.visible = kM > 0.01 && segsOn > 0;
      } catch (err) {
        broken = true;
        rays.visible = mirage.visible = false;
        console.warn('[sunrays] disabled', err);
      }
    },
  };
}
