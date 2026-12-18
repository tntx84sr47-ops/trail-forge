/**
 * GFX-CAUSTICS (LIVEOPS) — «sunlight nets on shallow beds». Rules and numbers: caustics-model.ts.
 * The bottom layer of the one lake overlay (render/lake-overlay.ts, 0 new draws). Each near lake pixel follows its view
 * ray down through the rippled surface (refraction) to the bed at the lake's own depth there, and lays the sun's net on
 * it: bright focused lines and a slightly darker floor between them, as much as the water lets through (its own
 * opacity and absorption both ways). Only by clear day, only within ~48 m; the finest ripples fade by pixel size. Hidden
 * on Low and with the battery saver. `?caustics=0` off; `window.__tfCaustics` = {stats}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lakeOverlay } from './lake-overlay';
import { CA, CAUSTICS_GLSL, causticsOff, steep, sunK } from './caustics-model';

const f = (v: number) => v.toFixed(4);

/** The light on the bed seen through the lake (premultiplied, output colour space, as every lake layer). */
const LAYER = /* glsl */ `
${CAUSTICS_GLSL}
uniform float uCaK, uCaS, uCaPx;
uniform vec2 uCaO;
vec4 caLayer(LakeCtx c){
  if (c.dist > ${f(CA.farHi)} || c.depth < ${f(CA.dLo)} || c.depth > ${f(CA.dHi)}) return vec4(0.);
  vec3 n = normalize(vec3(-c.g.x, 1., -c.g.y));
  vec3 rd = refract(-c.v, n, ${f(1 / CA.n)});
  vec2 bed = c.W.xz + rd.xz/max(-rd.y, .25)*c.depth;
  float fp = c.dist*uCaPx/max(c.v.y, .2); // a pixel's footprint on the bed
  float I = caI(bed - uCaO, uTime, c.depth, uCaS, uDir, fp);
  float sy = max(normalize(sunDir).y, .2);
  float aw = max(mix(.38, .95, smoothstep(0., 2.2, c.depth)), (.025 + .975*pow(1. - max(dot(n, c.v), 0.), 5.))*.9); // the water's own cover
  float k = uCaK*(1. - aw)*exp(-${f(CA.absorb)}*c.depth*(1./sy + 1./max(c.v.y, .2)))
    *smoothstep(${f(CA.dLo)}, ${f(CA.dIn)}, c.depth)*(1. - smoothstep(${f(CA.dOut)}, ${f(CA.dHi)}, c.depth))
    *(1. - smoothstep(${f(CA.farLo)}, ${f(CA.farHi)}, c.dist));
  vec3 tint = sunColor/max(max(sunColor.r, sunColor.g), max(sunColor.b, 1e-3))*vec3(.96, 1., .9);
  vec3 add = tint*${f(CA.gain)}*max(I - 1., 0.)*k;
  float a = ${f(CA.dark)}*max(1. - I, 0.)*k;
  return vec4(add, a); // light added on top, a little shade between the lines
}`;

type Stats = { off: boolean; on: boolean; lake: boolean; sun: number; steep: number; draws: number };
export type Caustics = { stats: Stats; update(st: GameState, scene: THREE.Scene): void };

export function createCaustics(): Caustics {
  const off = typeof location !== 'undefined' && causticsOff(location.search);
  const stats: Stats = { off, on: false, lake: false, sun: 0, steep: 0, draws: 0 };
  let boost = 1; // debug: window.__tfCaustics.boost(k)
  if (typeof window !== 'undefined') (window as unknown as { __tfCaustics: unknown }).__tfCaustics = { stats, boost: (k: number) => { boost = k; } };
  if (off) return { stats, update() {} };
  const ov = lakeOverlay();
  const L: Record<string, THREE.IUniform> = { uCaK: { value: 0 }, uCaS: { value: CA.sLo }, uCaPx: { value: 0.002 }, uCaO: { value: new THREE.Vector2() } };
  const buf = new THREE.Vector2();
  ov.register({
    key: 'caust', uniforms: L, glsl: LAYER, fn: 'caLayer',
    beforeRender: (renderer, _scene, camera) => { // one pixel's angle with this frame's camera and resolution
      const cam = camera as THREE.PerspectiveCamera;
      renderer.getDrawingBufferSize(buf);
      L.uCaPx!.value = cam.isPerspectiveCamera ? (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / Math.max(buf.y, 1) : 0.002;
    },
  });
  const sd = new THREE.Vector3();
  return {
    stats,
    update(st, scene) {
      const s = ov.sync(scene);
      if (!s) { stats.lake = false; ov.setOn('caust', false); return; }
      stats.lake = true;
      sd.copy(ov.shared.sunDir!.value as THREE.Vector3).normalize();
      const k = sunK(sd.y, fx.day.value, st.weather ?? 'clear');
      L.uCaK!.value = k * boost;
      L.uCaS!.value = steep(windU.str.value);
      const pp = st.player.position;
      (L.uCaO!.value as THREE.Vector2).set(Math.round(pp.x / CA.originM) * CA.originM, Math.round(pp.z / CA.originM) * CA.originM); // float precision
      const on = !(st.quality === 'low' || st.batterySaver) && s.visible && k > 0.002;
      ov.setOn('caust', on);
      stats.on = on;
      stats.sun = +k.toFixed(3);
      stats.steep = +(L.uCaS!.value as number).toFixed(3);
      stats.draws = 0; // drawn by the one lake overlay
    },
  };
}
