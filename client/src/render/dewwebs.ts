/**
 * GFX-DEWWEBS (LIVEOPS) — «dew-covered orb spider webs at dawn». Rules and numbers: dewwebs-model.ts.
 * One draw: an instanced quad per web (≤48, nearest first) standing in the grass round the camera, fixed in the world
 * (seen edge-on a web nearly vanishes, as a real one does); a procedural orb-web shader draws the radials, the capture
 * spiral, the hub, the frame and three anchor threads ~1 px wide, and the dew beads on them as twinkling points that blaze
 * when you look toward a low sun. Additive, depth-tested, no depth write, 0 lights; the v2 world only, none on Low or
 * with the battery saver. `?dewwebs=0` off; `window.__tfDewwebs` = {stats, force(k|null)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { cragEnv } from './crags-env.ts';
import { DW, WEB_GLSL, type Weather, type WebGround, dewK, dewwebsOff, webs, wetStep } from './dewwebs-model';

const Q = 1.35; // the quad's half size in web radii: room for the anchor threads
const MOVE_M = 2;

const VERT = /* glsl */ `
attribute vec2 aC;
attribute vec3 iPos;
attribute vec4 iP; // yaw, tilt, radius, seed
uniform float uT, uWind;
varying vec2 vP;
varying float vSeed, vFade;
varying vec3 vW;
void main(){
  vec2 c = aC*${Q.toFixed(2)};
  float cy = cos(iP.x), sy = sin(iP.x);
  vec3 right = vec3(cy, 0., -sy), fwd = vec3(sy, 0., cy);
  vec3 up = normalize(vec3(0., 1., 0.) + fwd*iP.y);
  float sway = sin(uT*1.7 + iP.w*40.)*uWind*.012*(1. + c.y);
  vec3 w = iPos + (right*c.x + up*c.y)*iP.z + fwd*sway;
  vP = c; vSeed = iP.w; vW = w;
  float d = length(w - cameraPosition);
  vFade = (1. - smoothstep(${DW.fadeLo.toFixed(1)}, ${DW.reach.toFixed(1)}, d))*smoothstep(.5, 1.3, d);
  gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
}`;

const FRAG = /* glsl */ `
${WEB_GLSL}
uniform float uK, uT;
uniform vec3 uSun, uSunCol, uSky;
varying vec2 vP;
varying float vSeed, vFade;
varying vec3 vW;
void main(){
  if (vFade < .01) discard;
  float bead, along;
  float d = dwSilk(vP, vSeed, bead, along);
  float px = max(fwidth(vP.x) + fwidth(vP.y), 1e-4)*.7; // web radii per pixel
  if (d > px*3.) discard;
  // energy-true: a dew-laden thread is ~0.03 web radii (silk + its dew film), so far off it only tints the pixel it crosses
  float silk = (1. - smoothstep(0., px*1.1, d))*clamp(.03/px, 0., 1.);
  float bc = abs(fract(along) - .5)*.05;
  float bd = length(vec2(bc, d));
  float on = step(bead, uK*.6);
  float bead1 = exp(-pow(bd/max(px*.8, .011), 2.))*on;
  float beadI = bead1*clamp(pow(.014/px, 2.), .15, 1.);
  vec3 view = normalize(vW - cameraPosition);
  float cs = dot(view, uSun);
  float up = smoothstep(-.03, .06, uSun.y);
  float fw = smoothstep(-.2, .97, cs);
  float g = .22 + up*(.18 + 1.6*fw*fw);
  float tw = pow(.5 + .5*sin(bead*61. + dot(cameraPosition, vec3(2.3, 1.7, 2.9)) + uT*.8), 12.);
  float spark = step(.94, fract(bead*37.))*tw*exp(-pow(bd/(px*1.3), 2.))*on; // a few beads flash the sun at you
  vec3 col = uSunCol*up*g*(silk*.42 + beadI*.75 + spark*2.) + uSky*(silk*.3 + beadI*.6);
  col *= vFade*mix(.35, 1., uK);
  if (max(col.r, max(col.g, col.b)) < .003) discard;
  gl_FragColor = vec4(col, 1.);
}`;

type Stats = { off: boolean; on: boolean; webs: number; k: number; wet: number; draws: number; v2: boolean };

export type DewWebs = { stats: Stats; update(st: GameState, cam: THREE.Vector3, now: number): void };

export function createDewWebs(scene: THREE.Scene): DewWebs {
  const off = typeof location !== 'undefined' && dewwebsOff(location.search);
  const stats: Stats = { off, on: false, webs: 0, k: 0, wet: 0, draws: 0, v2: false };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfDewwebs: unknown }).__tfDewwebs = { stats, force: (k: number | null) => { forced = k; } };
  if (off) return { stats, update() {} };

  const U = {
    uT: { value: 0 },
    uK: { value: 0 },
    uWind: { value: 0.3 },
    uSun: { value: new THREE.Vector3(1, 0.1, 0) },
    uSunCol: { value: new THREE.Color(1, 0.8, 0.55) },
    uSky: { value: new THREE.Color(0.5, 0.58, 0.7) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('aC', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(DW.max * 3), 3);
  const iP = new THREE.InstancedBufferAttribute(new Float32Array(DW.max * 4), 4);
  geo.setAttribute('iPos', iPos);
  geo.setAttribute('iP', iP);
  geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'dewwebs';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  scene.add(mesh);

  let key = '';
  let ground: WebGround | null = null;
  let seed = 0;
  let last = { x: 1e9, z: 1e9 };
  let wet = 0;
  let prevNow = 0;
  const t0 = performance.now();
  const SKY = new THREE.Color(0.5, 0.58, 0.7);
  const warm = new THREE.Color(1, 0.7, 0.42), white = new THREE.Color(1, 0.97, 0.9);

  const place = (cx: number, cz: number) => {
    const list = ground ? webs(seed, cx, cz, ground) : [];
    list.forEach((w, i) => {
      iPos.setXYZ(i, w.x, w.y, w.z);
      iP.setXYZW(i, w.yaw, w.tilt, w.r, w.seed);
    });
    iPos.needsUpdate = true;
    iP.needsUpdate = true;
    geo.instanceCount = list.length;
    stats.webs = list.length;
    last = { x: cx, z: cz };
  };

  return {
    stats,
    update(st, cam, now) {
      const dt = prevNow ? Math.min(0.5, (now - prevNow) / 1000) : 0;
      prevNow = now;
      const weather = (st.weather ?? 'clear') as Weather;
      wet = wetStep(wet, weather, dt);
      stats.wet = wet;
      const k = forced ?? dewK(st.timeOfDay, weather, wet);
      stats.k = k;
      const kk = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${(st.builds ?? []).length}`;
      if (kk !== key) {
        key = kk;
        ground = cragEnv(st);
        seed = st.seed;
        last = { x: 1e9, z: 1e9 };
      }
      stats.v2 = !!ground;
      const on = !!ground && k > 0.01 && st.quality !== 'low' && !st.batterySaver;
      mesh.visible = on;
      stats.on = on;
      stats.draws = on && geo.instanceCount > 0 ? 1 : 0;
      if (!on) return;
      if (Math.hypot(cam.x - last.x, cam.z - last.z) > MOVE_M) place(cam.x, cam.z);
      stats.draws = geo.instanceCount > 0 ? 1 : 0;
      const a = (st.timeOfDay - 0.25) * Math.PI * 2; // the sun as sky.ts places it (not clamped above the horizon)
      U.uSun.value.set(Math.cos(a) * 180, Math.sin(a) * 180, Math.sin(a * 0.35) * 40).normalize();
      U.uSunCol.value.copy(warm).lerp(white, Math.min(1, Math.max(0, (U.uSun.value.y - 0.05) / 0.35)));
      const dim = weather === 'clear' ? 1 : weather === 'fog' ? 0.55 : 0.3; // clouds hide the sun: no blaze, only the sky's light
      U.uSunCol.value.multiplyScalar(dim);
      U.uSky.value.copy(SKY).multiplyScalar(weather === 'fog' ? 1.7 : weather === 'clear' ? 1 : 1.25); // grey days: the webs show white in the even light
      U.uK.value = k;
      U.uT.value = (performance.now() - t0) / 1000;
      U.uWind.value = st.wind ?? 0.3;
    },
  };
}
