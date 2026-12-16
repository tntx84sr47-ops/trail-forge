import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { particleSeeds } from './campfire-fx-model';
import { steppeGround } from './steppe-model';
import { steppeEnv } from './steppe-env';
import { windU } from './wind';
import {
  DEVIL,
  DEVIL_LANES,
  DEVIL_PARTS,
  DOWN,
  DOWN_COUNT,
  type DevilPlan,
  type Quality,
  type Season,
  type Weather,
  devilEnvelope,
  devilFoot,
  devilPlan,
  devilSpots,
  downK,
  dryAirOff,
} from './dry-air-model';
import type { SteppeEnv } from './steppe-model';

/**
 * GFX-DRY-AIR (LIVEOPS) — «the dry season in the air».
 * D1: dust devils over the v2 steppe on hot dry-season middays (1 Points draw for up to 2 columns).
 * D2: thistledown drifting on the wind round the camera on open ground in the dry season (1 Points draw).
 * The steppe ground test is GFX-STEPPE's own (steppe-model / steppe-env, read-only). `?dryair=0` off;
 * `window.__tfDryAir` = {stats, force()}.
 */

const DEVIL_VERT = /* glsl */ `
attribute vec4 aSeed;
attribute vec2 aLane;   // lane, index fraction within the lane
uniform vec4 uFoot0, uFoot1;    // x, ground y, z, seed
uniform vec4 uShape0, uShape1;  // h, rTop, envelope, spin
uniform vec3 uWind;             // dir xy, strength
uniform float uT, uFrac, uPx;
varying float vA, vH;
void main(){
  bool l1 = aLane.x > .5;
  vec4 F = l1 ? uFoot1 : uFoot0;
  vec4 S = l1 ? uShape1 : uShape0;
  float env = S.z;
  float skirt = step(aSeed.w, .22);
  float hf = fract(aSeed.x + uT*(.05 + .06*aSeed.z));
  float h = S.x;
  float r = mix(${DEVIL.rBase.toFixed(2)}, S.y, pow(hf, 1.3))*(.65 + .7*aSeed.z);
  float y = hf*h;
  if (skirt > .5) { y = hf*1.4; r = 1.2 + aSeed.z*3.2*(.5 + .5*hf); }
  float ang = aSeed.y*6.2832 + S.w*uT*(2.8/(.6 + r*.35));
  vec2 lean = uWind.xy*(1.5 + 4.*uWind.z)*hf*hf*(h/20.);
  vec2 wob = vec2(sin(hf*3.1 + uT*.9 + F.w*10.), cos(hf*2.7 + uT*.7 + F.w*7.))*1.3*hf;
  vec3 w = vec3(F.x + lean.x + wob.x + cos(ang)*r, F.y + y, F.z + lean.y + wob.y + sin(ang)*r);
  float top = 1. - smoothstep(env*1.15 - .25, env*1.15, hf);  // the top dissolves first as it dies
  vA = env*top*(skirt > .5 ? .3 : .5*(1. - .5*hf))*step(aLane.y, uFrac);
  vH = hf;
  vec4 mv = viewMatrix*vec4(w, 1.);
  float d = -mv.z;
  gl_PointSize = vA > .003 ? clamp(uPx*(skirt > .5 ? 2.2 : 1.5 + 1.1*hf)/max(d, 1.), 2.5, 56.) : 0.;
  gl_Position = projectionMatrix*mv;
}`;

const DEVIL_FRAG = /* glsl */ `
uniform float uLight;
varying float vA, vH;
void main(){
  float r = length(gl_PointCoord - .5);
  float a = vA*(1. - smoothstep(.12, .5, r));
  if (a < .004) discard;
  vec3 col = mix(vec3(.46, .38, .29), vec3(.8, .7, .54), .45 + .4*vH)*uLight;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

const DOWN_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uC;      // centre x, ground y, z
uniform vec3 uWind;   // dir xy, strength
uniform vec3 uSun;
uniform float uT, uK, uPx, uR;
varying float vA, vFwd;
void main(){
  vec2 base = (aSeed.xy*2. - 1.)*uR;
  vec2 adv = uWind.xy*uT*(1.2 + 2.8*uWind.z)*(.8 + .4*aSeed.z);
  vec2 wp = uC.xz + mod(base + adv - uC.xz + uR, 2.*uR) - uR;
  wp += vec2(sin(uT*1.3 + aSeed.x*30.), cos(uT*1.1 + aSeed.y*30.))*.3;
  float y = uC.y + ${DOWN.yMin.toFixed(1)} + aSeed.z*${(DOWN.yMax - DOWN.yMin).toFixed(1)} + sin(uT*.7 + aSeed.w*20.)*.6;
  vec3 w = vec3(wp.x, y, wp.y);
  float edge = 1. - smoothstep(.8*uR, uR, length(wp - uC.xz));
  vA = step(aSeed.w, uK)*edge;
  vFwd = max(0., dot(normalize(w - cameraPosition), uSun));
  vec4 mv = viewMatrix*vec4(w, 1.);
  gl_PointSize = vA > .01 ? clamp(uPx*.24/max(-mv.z, .5), 2.5, 18.) : 0.;
  gl_Position = projectionMatrix*mv;
}`;

const DOWN_FRAG = /* glsl */ `
uniform float uLight;
varying float vA, vFwd;
void main(){
  float r = length(gl_PointCoord - .5);
  float core = 1. - smoothstep(.04, .14, r);
  float halo = 1. - smoothstep(.14, .5, r);
  float a = vA*(.9*core + .32*halo);
  if (a < .01) discard;
  float back = pow(vFwd, 4.);
  vec3 col = vec3(.95, .93, .88)*(.5 + .5*uLight) + vec3(1., .88, .66)*back*.9;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; devils: number; env: number[]; down: number; steppe: boolean; slot: number };
type Lane = { plan: DevilPlan | null; t0: number; start: { x: number; z: number } | null };

export type DryAir = {
  stats: Stats;
  update(now: number, cam: THREE.Vector3, heightAt: (x: number, z: number) => number, st: GameState, woods: number): void;
};

export function createDryAir(scene: THREE.Scene): DryAir {
  const off = typeof location !== 'undefined' && dryAirOff(location.search);
  const stats: Stats = { off, devils: 0, env: [0, 0], down: 0, steppe: false, slot: -1 };
  let forced: { x: number; z: number; h?: number; rTop?: number } | null = null;
  if (typeof window !== 'undefined')
    (window as unknown as { __tfDryAir: unknown }).__tfDryAir = { stats, force: (f: { x: number; z: number; h?: number; rTop?: number }) => (forced = f) };
  if (off) return { stats, update() {} };

  const time = { value: 0 };
  const light = { value: 1 };
  const wind = { value: new THREE.Vector3(1, 0, 0.3) };
  const px = { value: 600 };

  // D1 devils
  const per = DEVIL_PARTS.ultra;
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(per * 2 * 3), 3));
  dg.setAttribute('aSeed', new THREE.BufferAttribute(particleSeeds(per * 2, 307), 4));
  const lane = new Float32Array(per * 2 * 2);
  for (let i = 0; i < per * 2; i++) {
    lane[i * 2] = i < per ? 0 : 1;
    lane[i * 2 + 1] = (i % per) / per;
  }
  dg.setAttribute('aLane', new THREE.BufferAttribute(lane, 2));
  const devU = {
    uFoot0: { value: new THREE.Vector4() },
    uFoot1: { value: new THREE.Vector4() },
    uShape0: { value: new THREE.Vector4() },
    uShape1: { value: new THREE.Vector4() },
    uWind: wind,
    uT: time,
    uFrac: { value: 1 },
    uPx: px,
    uLight: light,
  };
  const devMat = new THREE.ShaderMaterial({ uniforms: devU, vertexShader: DEVIL_VERT, fragmentShader: DEVIL_FRAG, transparent: true, depthWrite: false });
  const devils = new THREE.Points(dg, devMat);
  devils.name = 'dryair-devils';

  // D2 thistledown
  const dmax = DOWN_COUNT.ultra;
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dmax * 3), 3));
  tg.setAttribute('aSeed', new THREE.BufferAttribute(particleSeeds(dmax, 401), 4));
  const downU = {
    uC: { value: new THREE.Vector3() },
    uWind: wind,
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uT: time,
    uK: { value: 0 },
    uPx: px,
    uR: { value: DOWN.r },
    uLight: light,
  };
  const downMat = new THREE.ShaderMaterial({ uniforms: downU, vertexShader: DOWN_VERT, fragmentShader: DOWN_FRAG, transparent: true, depthWrite: false });
  const down = new THREE.Points(tg, downMat);
  down.name = 'dryair-thistledown';

  const bufSize = new THREE.Vector2();
  const fwd = new THREE.Vector3(0, 0, -1);
  const onBefore = (renderer: THREE.WebGLRenderer, _s: THREE.Scene, camera: THREE.Camera) => {
    renderer.getDrawingBufferSize(bufSize);
    px.value = bufSize.y * 0.5 * ((camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] ?? 1.7);
    camera.getWorldDirection(fwd);
  };
  devils.onBeforeRender = onBefore;
  down.onBeforeRender = onBefore;
  for (const o of [devils, down]) {
    o.frustumCulled = false;
    o.castShadow = false;
    o.receiveShadow = false;
    o.visible = false;
    o.renderOrder = 3;
    o.raycast = () => {};
    scene.add(o);
  }

  let envKey = '';
  let env: SteppeEnv | null = null;
  let slotNow = -1;
  const lanes: Lane[] = [
    { plan: null, t0: 0, start: null },
    { plan: null, t0: 0, start: null },
  ];
  let broken = false;

  return {
    stats,
    update(now, cam, heightAt, st, woods) {
      if (broken) return;
      try {
        const q = ((st.quality ?? 'high') in DEVIL_PARTS ? st.quality : 'high') as Quality;
        const weather = (st.weather ?? 'clear') as Weather;
        const season = (st.season ?? 'wet') as Season;
        const tod = st.timeOfDay ?? 0.5;
        const sec = now / 1000;
        time.value = sec % 3600;
        wind.value.set(windU.dir.value.x, windU.dir.value.y, Math.min(1.5, windU.str.value));
        const ang = (tod - 0.25) * Math.PI * 2;
        const day = Math.max(0, Math.sin(ang));
        light.value = 0.45 + 0.55 * day;
        downU.uSun.value.set(Math.cos(ang) * 180, Math.max(8, Math.sin(ang) * 180), Math.sin(ang * 0.35) * 40).normalize();

        // D1 devils (v2 steppe only)
        const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
        if (key !== envKey) {
          envKey = key;
          env = steppeEnv(st);
        }
        stats.steppe = !!env;
        const nl = DEVIL_LANES[q];
        devU.uFrac.value = DEVIL_PARTS[q] / DEVIL_PARTS.ultra;
        const slot = Math.floor(sec / DEVIL.slotS);
        if (forced) {
          const f = forced;
          forced = null;
          lanes[0] = { plan: { angle: 0, dist: 0, life: 600, h: f.h ?? 22, rTop: f.rTop ?? 5.5, spin: 1, drift: 0, delay: 0, seed: 0.37 }, t0: sec - 300, start: { x: f.x, z: f.z } };
          slotNow = slot;
        } else if (slot !== slotNow) {
          slotNow = slot;
          for (let i = 0; i < 2; i++) {
            const L = lanes[i]!;
            if (L.plan && sec - L.t0 < L.plan.life) continue; // still spinning
            L.plan = null;
            L.start = null;
            if (i >= nl || !env) continue;
            const p = devilPlan(slot, i, tod, season, weather, st.wind ?? 0);
            if (!p) continue;
            const e = env;
            const spot = devilSpots(p, cam).find((s) => steppeGround(e, s.x, s.z));
            if (!spot) continue;
            L.plan = p;
            L.t0 = slot * DEVIL.slotS + p.delay;
            L.start = spot;
          }
        }
        stats.slot = slot;
        let any = 0;
        for (let i = 0; i < 2; i++) {
          const L = lanes[i]!;
          const foot = i === 0 ? devU.uFoot0.value : devU.uFoot1.value;
          const shape = i === 0 ? devU.uShape0.value : devU.uShape1.value;
          let e = 0;
          if (L.plan && L.start && i < Math.max(1, nl) && weather === 'clear') {
            const t = sec - L.t0;
            e = devilEnvelope(t, L.plan.life);
            const f = devilFoot(L.start, Math.max(0, t), { x: wind.value.x, y: wind.value.y }, L.plan.drift, L.plan.seed);
            foot.set(f.x, heightAt(f.x, f.z) - 0.2, f.z, L.plan.seed);
            shape.set(L.plan.h, L.plan.rTop, e, L.plan.spin);
          }
          if (e <= 0) shape.z = 0;
          stats.env[i] = Math.round(e * 100) / 100;
          if (e > 0.01) any++;
        }
        devils.visible = any > 0 && DEVIL_PARTS[q] > 0;
        stats.devils = devils.visible ? any : 0;

        // D2 thistledown
        const k = downK(tod, season, weather, st.wind ?? 0, woods) * (DOWN_COUNT[q] / DOWN_COUNT.ultra);
        downU.uK.value = k;
        down.visible = k > 0.01;
        if (down.visible) {
          fwd.y = 0;
          if (fwd.lengthSq() > 1e-4) fwd.normalize();
          const cx = cam.x + fwd.x * DOWN.ahead,
            cz = cam.z + fwd.z * DOWN.ahead;
          downU.uC.value.set(cx, heightAt(cx, cz), cz);
        }
        stats.down = down.visible ? Math.round(k * dmax) : 0;
      } catch (err) {
        broken = true;
        devils.visible = down.visible = false;
        console.warn('[dryair] disabled', err);
      }
    },
  };
}
