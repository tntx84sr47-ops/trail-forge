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
import { GL2, glintK, wetglintOff } from './wetglint-model';

const VERT = /* glsl */ `
attribute vec3 aP;
attribute vec3 aN;
attribute float aW;
attribute float aG;
varying vec2 vQ;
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
  vFace = smoothstep(-.1, .4, dot(aN.xz, dir));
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
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  float along = 1. - smoothstep(.15, 1., abs(vQ.y - (-.4))/1.4); // brightest near the mirror point
  float across = exp(-vQ.x*vQ.x*3.);
  float rough = mix(1., n2(vW*3.1)*.7 + n2(vW*9.7)*.5, ${GL2.breakup.toFixed(2)});
  float a = along*across*rough*vFace*uK*${GL2.alpha.toFixed(2)};
  if (a < .003) discard;
  gl_FragColor = vec4(uCol*a, 1.);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; on: boolean; k: number; glints: number; draws: number };
export type WetGlint = { stats: Stats; update(st: GameState, scene: THREE.Scene, spill: WindowSpill): void };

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
  const aP = mk(3), aN = mk(3), aW = mk(1), aG = mk(1);
  geo.setAttribute('aP', aP);
  geo.setAttribute('aN', aN);
  geo.setAttribute('aW', aW);
  geo.setAttribute('aG', aG);
  geo.instanceCount = 0;
  const U: Record<string, THREE.IUniform> = { uK: { value: 0 }, uCol: { value: new THREE.Color(0xffc46f) } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  mesh.name = 'wetglint';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.renderOrder = 2;
  let src: readonly PaneW[] | null = null;

  return {
    stats,
    update(st, scene, spill) {
      if (!mesh.parent) scene.add(mesh);
      const allowed = !(st.quality === 'low' || st.batterySaver);
      const k = allowed ? spill.lit() * (forced ?? glintK(fx.wet.value, fx.rain.value)) : 0;
      stats.k = +k.toFixed(3);
      if (k < 0.01) { mesh.visible = false; stats.on = false; stats.draws = 0; return; }
      const panes = spill.panes();
      if (panes !== src) {
        src = panes;
        const n = Math.min(panes.length, GL2.maxGlints);
        for (let i = 0; i < n; i++) { const p = panes[i]!; aP.setXYZ(i, p.x, p.y, p.z); aN.setXYZ(i, p.nx, 0, p.nz); aW.setX(i, p.w); aG.setX(i, p.g - 0.03); }
        geo.instanceCount = n;
        aP.needsUpdate = aN.needsUpdate = aW.needsUpdate = aG.needsUpdate = true;
        stats.glints = n;
      }
      U.uK!.value = k;
      mesh.visible = geo.instanceCount > 0;
      stats.on = mesh.visible;
      stats.draws = mesh.visible ? 1 : 0;
    },
  };
}
