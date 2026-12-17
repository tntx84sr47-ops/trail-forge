import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { mistEnv } from './mist-env.ts';
import { windU } from './wind';
import { type WaterField, rng, waterField } from './waterlife-model';
import { RW, type Weather, easeRain, patchSheets, surfaceAt, rainTarget, rainwaterOff, ringDensity, splashRate, splashSpot, sprayK } from './rainwater-model';

/**
 * GFX-RAINWATER (LIVEOPS) — where the rain lands: R1 raindrop rings on the rivers and tarns near the camera (the lake's own
 * water shader already has them; one flat patch at the nearest water level; the ground above the water hides it by depth), R2 tiny splash crowns on the ground round the
 * camera, R3 a low spray haze in a downpour. ≤2 draws only while it rains, 0 lights. `?rainwater=0` off;
 * `window.__tfRainwater` = {stats, force(k|null)}.
 */

const PATCH_VERT = /* glsl */ `
uniform vec4 uS[${RW.sheets}];
uniform float uN;
varying vec2 vW;
varying float vOn;
void main(){
  vec4 w = modelMatrix*vec4(position, 1.);
  // the water surface here: inverse-square blend of the nearby sheets that reach this point (rivers fall downstream)
  float sw = 0., sy = 0.;
  for (int i = 0; i < ${RW.sheets}; i++) {
    if (float(i) >= uN) break;
    vec4 s = uS[i];
    float d = length(w.xz - s.xy);
    if (d > s.w*2.2 + 4.) continue;
    float k = 1./(d*d + 1.);
    sw += k; sy += k*s.z;
  }
  vOn = sw > 0. ? 1. : 0.;
  w.y = sw > 0. ? sy/sw + .03 : -1e4;
  vW = w.xz;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const PATCH_FRAG = /* glsl */ `
uniform float uT, uK, uDen;
uniform vec2 uCam;
uniform vec3 uSky;
varying vec2 vW;
varying float vOn;
float h(vec2 c, float s){ return fract(sin(dot(c, vec2(127.1, 311.7)) + s*74.7)*43758.5453); }
float layer(vec2 p, float s, out float trough){
  float cell = ${RW.cell.toFixed(3)};
  vec2 c = floor(p/cell);
  float period = ${(RW.ringLife * 1.6).toFixed(3)};
  float ph = fract(uT/period + h(c, s));
  float u = ph*period/${RW.ringLife.toFixed(3)};
  trough = 0.;
  if (u >= 1. || h(c, s + 3.1) > uDen) return 0.;
  vec2 ctr = (c + .4 + .2*vec2(h(c, s + 1.3), h(c, s + 2.2)))*cell;
  float d = length(p - ctr);
  float r = ${RW.ringR.toFixed(3)}*(1. - pow(1. - u, 2.5));
  float a = pow(1. - u, 2.);
  float w = .035 + .035*u;
  trough = exp(-pow((d - r + w*1.5)/w, 2.))*a;
  return exp(-pow((d - r)/w, 2.))*a + exp(-pow(d/.05, 2.))*(1. - smoothstep(0., .15, u))*.8;
}
void main(){
  float t1, t2;
  float c1 = layer(vW, 0., t1);
  float c2 = layer(vW + vec2(.27, .19), 7., t2);
  float crest = max(c1, c2), trough = max(t1, t2);
  float fade = 1. - smoothstep(${(RW.patch * 0.55).toFixed(1)}, ${RW.patch.toFixed(1)}, length(vW - uCam));
  float a = max(crest*.8, trough*.6)*uK*fade*step(.999, vOn);
  if (a < .01) discard;
  vec3 col = crest >= trough ? min(uSky*1.3 + .1, vec3(1.)) : uSky*.35;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

const SPR_VERT = /* glsl */ `
attribute vec4 aP;  // x, y (ground), z, start time
attribute vec4 aQ;  // kind (0 splash, 1 spray), life, size, seed
uniform float uT;
uniform vec2 uWind;
varying vec2 vUv;
varying float vU, vKind, vSeed;
void main(){
  float u = (uT - aP.w)/aQ.y;
  vU = u; vKind = aQ.x; vSeed = aQ.w; vUv = position.xy;
  if (u < 0. || u > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 c = aP.xyz;
  vec2 sz;
  if (aQ.x < .5) { sz = vec2(aQ.z, aQ.z); c.y += aQ.z*.45; }
  else { sz = vec2(aQ.z, aQ.z*.28); c.xz += uWind*u*aQ.y; c.y += aQ.z*.1; }
  vec3 toCam = cameraPosition - c; toCam.y = 0.;
  vec3 right = normalize(cross(vec3(0., 1., 0.), normalize(toCam + vec3(1e-4, 0., 0.))));
  vec3 p = c + right*position.x*sz.x + vec3(0., 1., 0.)*position.y*sz.y;
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}`;

const SPR_FRAG = /* glsl */ `
uniform vec3 uSky;
uniform float uLight, uSpray;
varying vec2 vUv;
varying float vU, vKind, vSeed;
void main(){
  float a;
  vec3 col;
  if (vKind < .5) {
    // a crown: five drops thrown up in an arc, then falling, over a flat ring
    a = 0.;
    for (int i = 0; i < 5; i++) {
      float k = float(i) - 2.;
      float hgt = (.5 + .45*sin(vU*3.14159))*(1. - abs(k)*.22) - .45;
      vec2 dp = vec2(k*.2*(.6 + vU), hgt);
      a = max(a, 1. - smoothstep(.05, .09, length(vUv - dp)));
    }
    a = max(a, exp(-pow((vUv.y + .45)/.04, 2.))*step(abs(vUv.x), .35 + .3*vU)*.6);
    a *= (1. - vU)*.75;
    col = vec3(.86, .9, .95)*uLight;
  } else {
    float e = length(vUv*vec2(1., 1.4));
    a = (1. - smoothstep(.2, .5, e))*sin(vU*3.14159)*.3*uSpray;
    col = min(uSky*1.15 + .05, vec3(1.));
  }
  if (a < .01) discard;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; k: number; level: number | null; splashes: number; sprays: number };

export type Rainwater = {
  stats: Stats;
  update(now: number, camera: THREE.Camera, heightAt: (x: number, z: number) => number, st: GameState): void;
};

export function createRainwater(scene: THREE.Scene): Rainwater {
  const off = typeof location !== 'undefined' && rainwaterOff(location.search);
  const stats: Stats = { off, k: 0, level: null, splashes: 0, sprays: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfRainwater: unknown }).__tfRainwater = { stats, force: (k: number | null) => (forced = k) };
  if (off) return { stats, update() {} };

  // R1 the water patch
  const PU = { uS: { value: Array.from({ length: RW.sheets }, () => new THREE.Vector4()) }, uN: { value: 0 }, uT: { value: 0 }, uK: { value: 0 }, uDen: { value: 0 }, uCam: { value: new THREE.Vector2() }, uSky: { value: new THREE.Color(0.6, 0.65, 0.7) } };
  const pgeo = new THREE.PlaneGeometry(RW.patch * 2, RW.patch * 2, RW.grid, RW.grid);
  pgeo.rotateX(-Math.PI / 2);
  const patch = new THREE.Mesh(pgeo, new THREE.ShaderMaterial({ uniforms: PU, vertexShader: PATCH_VERT, fragmentShader: PATCH_FRAG, transparent: true, depthWrite: false, fog: false }));
  patch.name = 'rainwater-rings';
  patch.frustumCulled = false;
  patch.castShadow = patch.receiveShadow = false;
  patch.visible = false;
  patch.raycast = () => {};
  scene.add(patch);

  // R2/R3 sprites
  const n = RW.splashes + RW.sprays;
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-1e6), 4).setUsage(THREE.DynamicDrawUsage);
  const aQ = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP);
  g.setAttribute('aQ', aQ);
  g.instanceCount = n;
  const SU = { uT: { value: 0 }, uWind: { value: new THREE.Vector2(0.6, 0.2) }, uSky: PU.uSky, uLight: { value: 1 }, uSpray: { value: 0 } };
  const sprites = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: SU, vertexShader: SPR_VERT, fragmentShader: SPR_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  sprites.name = 'rainwater-splash';
  sprites.frustumCulled = false;
  sprites.castShadow = sprites.receiveShadow = false;
  sprites.visible = false;
  sprites.raycast = () => {};
  scene.add(sprites);

  const rand = rng(0x2a1d);
  const sprayEnd = new Float64Array(RW.sprays);
  let field: WaterField | null = null;
  let fieldKey = '';
  let k = 0, t = 0, lastNow = -1, owe = 0, next = 0;
  let levelAt = { x: 1e9, z: 1e9 };
  let level: number | null = null;
  let nearSheets: { x: number; z: number; y: number; r: number }[] = [];
  let broken = false;
  const fwd = new THREE.Vector3();

  return {
    stats,
    update(now, camera, heightAt, st) {
      if (broken) return;
      try {
        const dt = lastNow < 0 ? 0 : Math.min(0.1, (now - lastNow) / 1000);
        lastNow = now;
        t += dt;
        const quality = st.quality ?? 'high';
        k = forced ?? easeRain(k, rainTarget((st.weather ?? 'clear') as Weather), dt);
        stats.k = Math.round(k * 100) / 100;
        const cam = camera.position;
        const on = k > 0.01;
        if (!on) {
          patch.visible = sprites.visible = false;
          return;
        }
        // R1
        const key = `${st.worldV}|${st.seed}|${st.mapId}`;
        if (key !== fieldKey) {
          fieldKey = key;
          const env = mistEnv(st);
          field = env ? waterField({ ...env, lake: null }) : null; // the lake's own water shader already rings in rain (render/terrain.ts): rivers and tarns only
          levelAt = { x: 1e9, z: 1e9 };
        }
        if (Math.hypot(cam.x - levelAt.x, cam.z - levelAt.z) > 4) {
          const sh = patchSheets(field, cam.x, cam.z);
          sh.forEach((q, i) => PU.uS.value[i]!.set(q.x, q.z, q.y, q.r));
          PU.uN.value = sh.length;
          level = sh.length ? sh[0]!.y : null;
          nearSheets = sh;
          levelAt = { x: cam.x, z: cam.z };
        }
        stats.level = level === null ? null : Math.round(level * 100) / 100;
        patch.visible = level !== null;
        if (level !== null) {
          patch.position.set(Math.round(cam.x), 0, Math.round(cam.z));
          PU.uT.value = t;
          PU.uK.value = Math.min(1, k * 1.4);
          PU.uDen.value = ringDensity(k);
          PU.uCam.value.set(cam.x, cam.z);
        }
        const fog = scene.fog as THREE.FogExp2 | null;
        if (fog) PU.uSky.value.copy(fog.color);
        // R2 splashes
        camera.getWorldDirection(fwd);
        owe += splashRate(k, quality) * dt;
        let spawned = 0;
        while (owe >= 1 && spawned < 40) {
          owe -= 1;
          spawned++;
          const p = splashSpot(cam.x, cam.z, fwd.x, fwd.z, rand);
          const gy = heightAt(p.x, p.z);
          const wy = nearSheets.length ? surfaceAt(nearSheets, p.x, p.z) : null;
          const y = wy !== null && gy < wy ? wy : gy; // on the water: the splash stands on its surface
          const i = next;
          next = (next + 1) % RW.splashes;
          aP.setXYZW(i, p.x, y, p.z, t);
          aQ.setXYZW(i, 0, RW.splashLife * (0.8 + rand() * 0.4), 0.24 + rand() * 0.14, rand());
          stats.splashes++;
        }
        if (owe > 40) owe = 0;
        // R3 spray
        const sk = sprayK(k, quality);
        SU.uSpray.value = sk;
        if (sk > 0) {
          for (let j = 0; j < RW.sprays; j++) {
            if (sprayEnd[j]! > t) continue;
            const a = rand() * Math.PI * 2, d = 3 + Math.sqrt(rand()) * RW.sprayFar;
            const x = cam.x + Math.cos(a) * d, z = cam.z + Math.sin(a) * d;
            const life = RW.sprayLife[0] + rand() * (RW.sprayLife[1] - RW.sprayLife[0]);
            const i = RW.splashes + j;
            const t0 = t - rand() * life * 0.3;
            aP.setXYZW(i, x, heightAt(x, z), z, t0);
            aQ.setXYZW(i, 1, life, RW.spraySize[0] + rand() * (RW.spraySize[1] - RW.spraySize[0]), rand());
            sprayEnd[j] = t0 + life;
            stats.sprays++;
          }
        }
        aP.needsUpdate = aQ.needsUpdate = true;
        SU.uT.value = t;
        const s = Math.sin(((st.timeOfDay ?? 0.5) - 0.25) * Math.PI * 2);
        SU.uLight.value = 0.3 + 0.7 * Math.min(1, Math.max(0, s * 3 + 0.25));
        SU.uWind.value.set(windU.dir.value.x * (0.6 + 1.6 * windU.str.value), windU.dir.value.y * (0.6 + 1.6 * windU.str.value));
        sprites.visible = true;
      } catch (err) {
        broken = true;
        patch.visible = sprites.visible = false;
        console.warn('[rainwater] disabled', err);
      }
    },
  };
}
