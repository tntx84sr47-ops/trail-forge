/**
 * GFX-FOGWALK (LIVEOPS) — «fog you walk through». Rules and numbers: fogwalk-model.ts.
 * One instanced draw: a camera-facing (about the vertical) quad per billow standing on the ground, its shape a soft
 * ellipse eaten by a drifting value-noise, coloured from the scene fog (brighter toward the sun). Placement is per frame
 * on the CPU (≤56 heightAt calls); a billow out of reach is collapsed in the vertex shader, so it costs no pixels.
 * Fog / mist amounts come from GFX-FOGSKY's rules (fogTargets + ease). None on Low or with the battery saver.
 * `?fogwalk=0` off; `window.__tfFogwalk` = {stats, force({fog, mist}|null)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { ease, fogTargets } from './fogsky-model';
import { FW, type Billow, billows, distFade, driftSpeed, fogwalkOff, look, place } from './fogwalk-model';

const VERT = /* glsl */ `
attribute vec2 aC;
attribute vec4 iP; // x, ground y, z, fade
attribute vec3 iS; // width, height, seed
uniform float uHk;
varying vec2 vUv;
varying float vFade, vSeed;
varying vec3 vW;
void main(){
  vFade = iP.w; vSeed = iS.z; vUv = aC;
  if (iP.w < .005) { gl_Position = vec4(2., 2., 2., 1.); return; } // out of reach: no pixels
  vec3 base = iP.xyz;
  vec3 to = base - cameraPosition;
  vec3 right = normalize(vec3(to.z, 0., -to.x));
  vec3 w = base + right*aC.x*iS.x*.5 + vec3(0., (aC.y*1.1 - .1)*iS.y*uHk, 0.); // its foot a little under the ground
  vW = w;
  gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
}`;

const FRAG = /* glsl */ `
uniform float uA, uT;
uniform vec3 uCol, uSun, uSunCol;
varying vec2 vUv;
varying float vFade, vSeed;
varying vec3 vW;
float fwH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float fwN(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3. - 2.*f);
  return mix(mix(fwH(i), fwH(i + vec2(1., 0.)), f.x), mix(fwH(i + vec2(0., 1.)), fwH(i + vec2(1., 1.)), f.x), f.y);
}
void main(){
  vec2 q = vec2(vUv.x, vUv.y*1.8 - .8); // -1..1 across, the bulk low
  float r = length(q);
  float body = 1. - smoothstep(.35, 1., r);
  vec2 p = vUv*vec2(2.2, 1.4) + vec2(vSeed*17. - uT*.05, vSeed*9. + uT*.02);
  float n = fwN(p*1.7)*.55 + fwN(p*3.9 + 3.1)*.3 + fwN(p*8.3 + 7.7)*.15;
  float a = body*smoothstep(.15, .6, n + body*.25)*uA*vFade;
  a *= smoothstep(0., .15, vUv.y*.5 + .5); // a soft foot
  if (a < .004) discard;
  vec3 view = normalize(vW - cameraPosition);
  float fw = smoothstep(.2, 1., dot(view, uSun))*smoothstep(-.03, .08, uSun.y);
  vec3 col = uCol + uSunCol*fw*.35;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; on: boolean; fog: number; mist: number; billows: number; shown: number; draws: number };

export type FogWalk = { stats: Stats; update(st: GameState, cam: THREE.Camera, scene: THREE.Scene, heightAt: (x: number, z: number) => number): void };

export function createFogWalk(scene: THREE.Scene): FogWalk {
  const off = typeof location !== 'undefined' && fogwalkOff(location.search);
  const stats: Stats = { off, on: false, fog: 0, mist: 0, billows: 0, shown: 0, draws: 0 };
  let forced: { fog: number; mist: number } | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfFogwalk: unknown }).__tfFogwalk = { stats, force: (f: { fog: number; mist: number } | null) => { forced = f; } };
  if (off) return { stats, update() {} };

  const U = {
    uA: { value: 0 },
    uT: { value: 0 },
    uHk: { value: 1 },
    uCol: { value: new THREE.Color(0.8, 0.82, 0.84) },
    uSun: { value: new THREE.Vector3(1, 0.2, 0) },
    uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const all = billows(FW.countHi);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('aC', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const iP = new THREE.InstancedBufferAttribute(new Float32Array(FW.countHi * 4), 4);
  const iS = new THREE.InstancedBufferAttribute(new Float32Array(FW.countHi * 3), 3);
  all.forEach((b, i) => iS.setXYZ(i, b.w, b.h, b.seed));
  geo.setAttribute('iP', iP);
  geo.setAttribute('iS', iS);
  geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fogwalk';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  mesh.raycast = () => {};
  scene.add(mesh);

  let fog = 0, mist = 0, drift = 0;
  let last = performance.now();
  const t0 = last;
  const WHITE = new THREE.Color(1, 1, 1);

  return {
    stats,
    update(st, cam, sc, heightAt) {
      const now = performance.now();
      const dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      const t = forced ?? fogTargets(st.weather ?? 'clear', st.timeOfDay, st.wind ?? 0);
      fog = forced ? t.fog : ease(fog, t.fog, dt);
      mist = forced ? t.mist : ease(mist, t.mist, dt);
      stats.fog = +fog.toFixed(3);
      stats.mist = +mist.toFixed(3);
      const n = st.quality === 'low' || st.batterySaver ? 0 : st.quality === 'medium' ? FW.countMed : FW.countHi;
      const lk = look(fog, mist);
      const on = n > 0 && lk.alpha > 0.004;
      mesh.visible = on;
      stats.on = on;
      stats.draws = on ? 1 : 0;
      if (!on) return;
      drift += driftSpeed(st.wind ?? 0.3) * dt;
      const cx = cam.position.x, cz = cam.position.z;
      let shown = 0;
      for (let i = 0; i < n; i++) {
        const b: Billow = all[i]!;
        const p = place(b, drift, cx, cz);
        const f = distFade(p.d);
        iP.setXYZW(i, p.x, f > 0.005 ? heightAt(p.x, p.z) : 0, p.z, f);
        if (f > 0.005) shown++;
      }
      iP.needsUpdate = true;
      geo.instanceCount = n;
      stats.billows = n;
      stats.shown = shown;
      const fc = (sc.fog as THREE.FogExp2 | null)?.color;
      if (fc) U.uCol.value.copy(fc);
      U.uSunCol.value.copy(U.uCol.value).lerp(WHITE, 0.7);
      const a = (st.timeOfDay - 0.25) * Math.PI * 2; // the sun as sky.ts places it
      U.uSun.value.set(Math.cos(a) * 180, Math.sin(a) * 180, Math.sin(a * 0.35) * 40).normalize();
      U.uA.value = lk.alpha;
      U.uHk.value = lk.hk;
      U.uT.value = (now - t0) / 1000;
    },
  };
}
