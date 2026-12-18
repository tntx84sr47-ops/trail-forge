/**
 * GFX-WETSHORE (LIVEOPS) — «the wet lake shore». Rules and numbers: wetshore-model.ts.
 * One ring mesh hugging the ground along the lake's real shoreline (shared/world/croc-shore.ts bankR, read-only; the
 * terrain and the lake untouched): each vertex knows its height above the water and its direction from the lake centre.
 * The shader darkens the damp band, runs the swash up and back as a glossy sheet with a thin foam front (bigger on the
 * downwind shore), lets the sand dry behind it, and darkens the whole band in rain. 1 draw, drawn before the water so
 * the lake lies over its underwater edge. Hidden on Low and with the battery saver. `?wetshore=0` off;
 * `window.__tfWetshore` = {stats}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { bankR } from '@shared/world/croc-shore.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lakeOverlay } from './lake-overlay';
import { WETSHORE_GLSL, WS, period, wetshoreOff } from './wetshore-model';

const VERT = /* glsl */ `
attribute float aH;
attribute float aAng;
varying float vH;
varying float vAng;
varying vec3 vW;
void main(){
  vH = aH;
  vAng = aAng;
  vec4 wp = modelMatrix*vec4(position, 1.);
  vW = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;

const FRAG = /* glsl */ `
${WETSHORE_GLSL}
uniform float uTime, uRain, uStr, uRunLo, uRunStr, uExpo, uP, uDay;
uniform vec2 uDir;
uniform vec3 sunDir, sunColor, bottomColor;
varying float vH;
varying float vAng;
varying vec3 vW;
float wsHash(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){
  if (vH < -.03) discard; // under the water: the lake's own bed
  float dist = length(cameraPosition - vW);
  float far = 1. - smoothstep(${WS.farLo.toFixed(1)}, ${WS.farHi.toFixed(1)}, dist);
  if (far <= 0.) discard;
  vec2 nrm = vec2(cos(vAng), sin(vAng));
  float expo = clamp(dot(nrm, uDir), 0., 1.);
  float R = uRunLo + uRunStr*uStr*(uExpo + (1. - uExpo)*expo);
  // the waves reach the shore one after another along it; each set a little different
  float ph = fract(vAng*${(17 / (2 * Math.PI)).toFixed(4)} + .3*sin(vAng*5.) );
  float cyc = floor(uTime/uP + ph);
  R *= .75 + .5*wsHash(cyc + floor(vAng*40.));
  vec3 w = wsWet(max(vH, 0.), uTime, R, uP, ph, uRain);
  vec3 v = normalize(cameraPosition - vW);
  float F = .02 + .98*pow(1. - max(v.y, 0.), 5.);
  vec3 r = reflect(-v, vec3(0., 1., 0.));
  vec3 sky = bottomColor*(.35 + .65*uDay) + sunColor*pow(max(dot(r, normalize(sunDir)), 0.), 220.)*2.*uDay;
  float aS = w.x*clamp(F + .12, 0., 1.)*${WS.gloss.toFixed(3)};
  float aD = w.y*${WS.dark.toFixed(3)}*smoothstep(-.03, .0, vH);
  float aF = w.z*${WS.foam.toFixed(3)}*smoothstep(.0, .01, vH);
  vec4 o = vec4(0., 0., 0., aD);
  o = vec4(linearToOutputTexel(vec4(sky, 1.)).rgb*aS, aS) + o*(1. - aS);
  o = vec4(linearToOutputTexel(vec4(vec3(.9, .93, .95)*(.4 + .6*uDay), 1.)).rgb*aF, aF) + o*(1. - aF);
  o *= far;
  if (o.a < .004) discard;
  gl_FragColor = o;
}`;

type Stats = { off: boolean; on: boolean; built: boolean; verts: number; gaps: number; level: number; draws: number };
export type WetShore = { stats: Stats; update(st: GameState, scene: THREE.Scene): void };

/** The ring along the shore: rows of vertices on the ground at WS.rows from the waterline, broken at inlets. */
export function buildShoreRing(env: { lake: { x: number; z: number }; lakeRadius: number; waterLevel: number; heightAt: (x: number, z: number) => number }) {
  const n = WS.dirs, rows = WS.rows.length;
  const pos: number[] = [], hs: number[] = [], angs: number[] = [], idx: number[] = [];
  const at: (number | null)[] = [];
  for (let i = 0; i < n; i++) at.push(bankR(env, (i / n) * Math.PI * 2));
  const base: number[] = [];
  let gaps = 0;
  for (let i = 0; i < n; i++) {
    const r = at[i];
    base.push(pos.length / 3);
    if (r === null || r === undefined) continue;
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    for (const dr of WS.rows) {
      const x = env.lake.x + c * (r + dr), z = env.lake.z + s * (r + dr);
      const y = env.heightAt(x, z);
      pos.push(x, Math.max(y, env.waterLevel - 0.05) + WS.lift, z);
      hs.push(y - env.waterLevel);
      angs.push(a);
    }
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ri = at[i], rj = at[j];
    if (ri == null || rj == null) continue;
    if (Math.abs(ri - rj) > WS.gapM) { gaps++; continue; }
    const a = base[i]!, b = base[j]!;
    for (let k = 0; k < rows - 1; k++) idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aH', new THREE.Float32BufferAttribute(hs, 1));
  g.setAttribute('aAng', new THREE.Float32BufferAttribute(angs, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return { geometry: g, gaps };
}

export function createWetShore(): WetShore {
  const off = typeof location !== 'undefined' && wetshoreOff(location.search);
  const stats: Stats = { off, on: false, built: false, verts: 0, gaps: 0, level: 0, draws: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfWetshore: unknown }).__tfWetshore = { stats };
  if (off) return { stats, update() {} };
  const sh = lakeOverlay().shared; // the sky's sun and horizon colours, by reference from the lake once it is found
  const U: Record<string, THREE.IUniform> = {
    uTime: fx.time, uRain: fx.rain, uDay: fx.day, uDir: windU.dir, uStr: windU.str,
    uRunLo: { value: WS.runLo }, uRunStr: { value: WS.runStr }, uExpo: { value: WS.expoMin }, uP: { value: WS.periodLo },
    sunDir: sh.sunDir!, sunColor: sh.sunColor!, bottomColor: sh.bottomColor!,
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -4;
  let mesh: THREE.Mesh | null = null;
  let key = '';
  return {
    stats,
    update(st, scene) {
      const k = `${st.seed}|${st.mapId}|${st.worldV}`;
      if (k !== key || !mesh || !mesh.parent) {
        key = k;
        mesh?.removeFromParent();
        mesh?.geometry.dispose();
        const c = createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1);
        const ring = buildShoreRing(c);
        mesh = new THREE.Mesh(ring.geometry, mat);
        mesh.name = 'wetshore';
        mesh.renderOrder = 0.5; // after the ground, before the lake (renderOrder 1) so the water lies over its wet edge
        mesh.raycast = () => {};
        scene.add(mesh);
        stats.built = true;
        stats.verts = ring.geometry.getAttribute('position').count;
        stats.gaps = ring.gaps;
        stats.level = +c.waterLevel.toFixed(2);
      }
      // the shared sky uniforms are replaced by the lake's own once the overlay finds it
      U.sunDir = sh.sunDir!; U.sunColor = sh.sunColor!; U.bottomColor = sh.bottomColor!;
      U.uP!.value = period(windU.str.value);
      const on = !(st.quality === 'low' || st.batterySaver);
      mesh.visible = on;
      stats.on = on;
      stats.draws = on ? 1 : 0;
    },
  };
}
