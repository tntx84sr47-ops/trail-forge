/**
 * GFX-LITRAIN (LIVEOPS) — «rain in the light». Rules and numbers: litrain-model.ts.
 * For each lit pane near the camera (GFX-WINDOWSPILL panes(), as they are) LR.perPane drops fall through a soft volume
 * in front of the glass; the vertex shader times them (rain speed, own phase), slants them a little with the wind and
 * billboards each as a thin streak; the fragment lights it warm by its distance to the pane. One additive instanced
 * draw, at night in rain only. Off on Low / battery saver and with `?litrain=0`; `window.__tfLitrain` = {stats, rain(v)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import type { PaneW, WindowSpill } from './windowspill';
import { LR, dropSlot, hr, litRainK, litrainOff } from './litrain-model';

const VERT = /* glsl */ `
attribute vec3 aP;
attribute vec3 aN;
attribute vec3 aD; // across (-1..1), out (m), phase seed
attribute vec2 aWG; // pane width, ground height
uniform float uTime, uWind;
uniform vec2 uDir;
varying vec2 vQ;
varying float vL;
void main(){
  vQ = position.xy;
  float top = aP.y + ${LR.above.toFixed(2)};
  float H = max(.5, top - aWG.y);
  float fall = fract(uTime*${LR.speed.toFixed(2)}/H + aD.z)*H;
  vec3 side = vec3(-aN.z, 0., aN.x);
  vec3 p = aP + aN*aD.y + side*aD.x*aWG.x*${LR.halfW.toFixed(2)};
  p.y = top - fall;
  p.xz += uDir*uWind*.25*(fall/H); // a little slant downwind
  vec3 d = p - aP;
  vL = exp(-dot(d, d)/${(LR.reach * LR.reach).toFixed(3)});
  vec3 toC = cameraPosition - p;
  vec3 rt = normalize(cross(vec3(0., 1., 0.), toC));
  p += rt*position.x*${LR.width.toFixed(4)} + vec3(0., position.y*${LR.len.toFixed(3)}, 0.);
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}`;

const FRAG = /* glsl */ `
uniform float uK;
uniform vec3 uCol;
varying vec2 vQ;
varying float vL;
void main(){
  float a = (1. - abs(vQ.x))*smoothstep(-1., .2, vQ.y)*(1. - smoothstep(.6, 1., vQ.y))*vL*uK*${LR.alpha.toFixed(2)};
  if (a < .004) discard;
  gl_FragColor = vec4(uCol*a, 1.);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; on: boolean; k: number; panes: number; drops: number; draws: number };
export type LitRain = { stats: Stats; update(st: GameState, scene: THREE.Scene, spill: WindowSpill): void };

export function createLitRain(): LitRain {
  const off = typeof location !== 'undefined' && litrainOff(location.search);
  const stats: Stats = { off, on: false, k: 0, panes: 0, drops: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfLitrain: unknown }).__tfLitrain = { stats, rain: (v: number | null) => { forced = v; } };
  if (off) return { stats, update() {} };

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mk = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(LR.maxDrops * n), n).setUsage(THREE.DynamicDrawUsage);
  const aP = mk(3), aN = mk(3), aD = mk(3), aWG = mk(2);
  geo.setAttribute('aP', aP);
  geo.setAttribute('aN', aN);
  geo.setAttribute('aD', aD);
  geo.setAttribute('aWG', aWG);
  geo.instanceCount = 0;
  const U: Record<string, THREE.IUniform> = { uTime: fx.time, uWind: windU.str, uDir: windU.dir, uK: { value: 0 }, uCol: { value: new THREE.Color(0xffc46f) } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  mesh.name = 'litrain';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.renderOrder = 6;
  let src: readonly PaneW[] | null = null;

  return {
    stats,
    update(st, scene, spill) {
      if (!mesh.parent) scene.add(mesh);
      const allowed = !(st.quality === 'low' || st.batterySaver);
      const k = allowed ? litRainK(spill.lit(), forced ?? fx.rain.value) : 0;
      stats.k = +k.toFixed(3);
      if (k < 0.01) { mesh.visible = false; stats.on = false; stats.draws = 0; return; }
      const panes = spill.panes();
      if (panes !== src) {
        src = panes;
        let n = 0;
        for (const p of panes) {
          const seed = hr(p.x * 0.37 + p.z * 1.91 + p.y);
          for (let i = 0; i < LR.perPane && n < LR.maxDrops; i++, n++) {
            const s = dropSlot(i, seed);
            aP.setXYZ(n, p.x, p.y, p.z); aN.setXYZ(n, p.nx, 0, p.nz); aD.setXYZ(n, s.across, s.out, hr(seed * 11 + i * 0.73)); aWG.setXY(n, p.w, p.g - 0.03);
          }
        }
        geo.instanceCount = n;
        aP.needsUpdate = aN.needsUpdate = aD.needsUpdate = aWG.needsUpdate = true;
        stats.panes = panes.length;
        stats.drops = n;
      }
      U.uK!.value = k;
      mesh.visible = geo.instanceCount > 0;
      stats.on = mesh.visible;
      stats.draws = mesh.visible ? 1 : 0;
    },
  };
}
