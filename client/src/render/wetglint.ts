/**
 * GFX-WETGLINT (LIVEOPS) — «lights shine on wet ground». Rules and numbers: wetglint-model.ts.
 * The lit windows near the camera (the GFX-WINDOWSPILL pane scan, as it is) each get one ground quad that the vertex
 * shader places every frame at the window's mirror point between it and the camera and stretches toward the
 * camera (rough-mirror smear); the fragment fades it along and across and breaks it up with world-space noise (the
 * ground is not glass). One additive instanced draw at night on wet ground. Off on Low / battery saver and with
 * `?wetglint=0`; `window.__tfWetglint` = {stats, wet(v)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import type { PaneW, WindowSpill } from './windowspill';
import type { NightLights } from './nightlights';
import type { NightLight } from './nightlights-model';
import { GL2, glintK, wetglintOff } from './wetglint-model';

const VERT = /* glsl */ `
attribute vec3 aP;
attribute vec3 aN;
attribute float aW;
attribute float aG;
attribute float aK; // 0: a window (uKw), > 0: an omni light of this strength (uKl)
uniform float uKw, uKl;
varying vec2 vQ;
varying float vK;
varying vec2 vW;
varying float vFace;
void main(){
  vQ = position.xy;
  float hL = max(0., aP.y - aG), hE = max(${GL2.minEye.toFixed(2)}, cameraPosition.y - aG);
  vec2 v = cameraPosition.xz - aP.xz;
  float d = max(length(v), 1e-4);
  vec2 dir = v/d;
  vec2 m = aP.xz + v*(hL/(hL + hE));
  float len = clamp(${GL2.lenK.toFixed(2)}*d, ${GL2.lenMin.toFixed(2)}, ${GL2.lenMax.toFixed(2)});
  float wid = .5*aW*${GL2.widthK.toFixed(2)};
  vFace = dot(aN.xz, aN.xz) < .25 ? 1. : smoothstep(-.1, .4, dot(aN.xz, dir)); // omni lights face everyone
  vK = aK > 0. ? uKl*aK : uKw;
  // the smear runs mostly toward the eye from the mirror point, a little beyond it
  vec2 p = m + dir*(position.y*.5 + .2)*len + vec2(-dir.y, dir.x)*position.x*wid;
  vW = p;
  gl_Position = projectionMatrix*viewMatrix*vec4(p.x, aG + .04, p.y, 1.);
}`;

const FRAG = /* glsl */ `
uniform float uK;
uniform vec3 uCol;
varying vec2 vQ;
varying vec2 vW;
varying float vFace;
varying float vK;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  float along = 1. - smoothstep(.15, 1., abs(vQ.y - (-.4))/1.4); // brightest near the mirror point
  float across = exp(-vQ.x*vQ.x*3.);
  float rough = mix(1., n2(vW*3.1)*.7 + n2(vW*9.7)*.5, ${GL2.breakup.toFixed(2)});
  float a = along*across*rough*vFace*vK*uK*${GL2.alpha.toFixed(2)};
  if (a < .003) discard;
  gl_FragColor = vec4(uCol*a, 1.);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; on: boolean; k: number; glints: number; draws: number };
export type WetGlint = { stats: Stats; update(st: GameState, scene: THREE.Scene, spill: WindowSpill, lights?: NightLights): void };

export function createWetGlint(): WetGlint {
  const off = typeof location !== 'undefined' && wetglintOff(location.search);
  const stats: Stats = { off, on: false, k: 0, glints: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfWetglint: unknown }).__tfWetglint = { stats, wet: (v: number | null) => { forced = v; } };
  if (off) return { stats, update() {} };

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mk = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(GL2.maxGlints * n), n).setUsage(THREE.DynamicDrawUsage);
  const aP = mk(3), aN = mk(3), aW = mk(1), aG = mk(1), aK = mk(1);
  geo.setAttribute('aP', aP);
  geo.setAttribute('aN', aN);
  geo.setAttribute('aW', aW);
  geo.setAttribute('aG', aG);
  geo.setAttribute('aK', aK);
  geo.instanceCount = 0;
  const U: Record<string, THREE.IUniform> = { uK: { value: 0 }, uKw: { value: 0 }, uKl: { value: 0 }, uCol: { value: new THREE.Color(0xffc46f) } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  mesh.name = 'wetglint';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.renderOrder = 2;
  let src: readonly PaneW[] | null = null;
  let src2: readonly NightLight[] | null = null;

  return {
    stats,
    update(st, scene, spill, lights) {
      if (!mesh.parent) scene.add(mesh);
      const allowed = !(st.quality === 'low' || st.batterySaver);
      const kw = spill.lit(), kl = lights?.lit() ?? 0;
      const k = allowed ? (forced ?? glintK(fx.wet.value, fx.rain.value)) : 0;
      stats.k = +(k * Math.max(kw, kl)).toFixed(3);
      if (stats.k < 0.01) { mesh.visible = false; stats.on = false; stats.draws = 0; return; }
      const panes = spill.panes(), pts = lights?.points() ?? [];
      if (panes !== src || pts !== src2) {
        src = panes;
        src2 = pts;
        let n = 0;
        for (const p of panes) { if (n >= GL2.maxGlints) break; aP.setXYZ(n, p.x, p.y, p.z); aN.setXYZ(n, p.nx, 0, p.nz); aW.setX(n, p.w); aG.setX(n, p.g - 0.03); aK.setX(n, 0); n++; }
        for (const p of pts) { if (n >= GL2.maxGlints) break; aP.setXYZ(n, p.x, p.y, p.z); aN.setXYZ(n, 0, 0, 0); aW.setX(n, p.w); aG.setX(n, p.g); aK.setX(n, p.k); n++; }
        geo.instanceCount = n;
        aP.needsUpdate = aN.needsUpdate = aW.needsUpdate = aG.needsUpdate = aK.needsUpdate = true;
        stats.glints = n;
      }
      U.uKw!.value = kw;
      U.uKl!.value = kl;
      U.uK!.value = k;
      mesh.visible = geo.instanceCount > 0;
      stats.on = mesh.visible;
      stats.draws = mesh.visible ? 1 : 0;
    },
  };
}
