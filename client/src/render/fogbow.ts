/**
 * GFX-FOGBOW (LIVEOPS) — «the white rainbow in the morning fog». Rules and numbers: fogbow-model.ts.
 * One additive band mesh round the anti-solar point (GFX-RAINBOW's band geometry, shared read-only), scaled to stand in
 * the mist FB.dist metres away, so nearer ground, trees and buildings hide its foot. 1 draw only while it shows, 0 lights.
 * `?fogbow=0` off; `window.__tfFogbow` = {stats, force(k|null)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { bandGeometry } from './rainbow.ts';
import { sunVec } from './rainbow-model.ts';
import { FB, FOGBOW_GLSL, fogbowK, fogbowOff } from './fogbow-model';

const BAND_R = 320; // rainbow.ts's band radius

const VERT = /* glsl */ `
attribute float aDeg;
varying float vDeg;
void main(){
  vDeg = aDeg;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
}`;

const FRAG = /* glsl */ `
uniform float uK;
uniform vec3 uSunCol;
varying float vDeg;
${FOGBOW_GLSL}
void main(){
  vec3 c = fbBow(vDeg)*uSunCol*uK*.22;
  if (max(c.r, max(c.g, c.b)) < .002) discard;
  gl_FragColor = vec4(c, 1.);
}`;

type Stats = { off: boolean; on: boolean; k: number; draws: number };

export type FogBow = { stats: Stats; update(st: GameState, cam: THREE.Vector3): void };

export function createFogBow(scene: THREE.Scene): FogBow {
  const off = typeof location !== 'undefined' && fogbowOff(location.search);
  const stats: Stats = { off, on: false, k: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfFogbow: unknown }).__tfFogbow = { stats, force: (k: number | null) => { forced = k; } };
  if (off) return { stats, update() {} };

  const U = { uK: { value: 0 }, uSunCol: { value: new THREE.Color(1, 0.95, 0.88) } };
  const mesh = new THREE.Mesh(bandGeometry(), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  }));
  mesh.name = 'fogbow';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.visible = false;
  mesh.scale.setScalar(FB.dist / BAND_R);
  mesh.raycast = () => undefined;
  scene.add(mesh);
  const AXIS = new THREE.Vector3(0, 0, -1), anti = new THREE.Vector3();
  const warm = new THREE.Color(1, 0.86, 0.7), white = new THREE.Color(1, 0.97, 0.94);

  return {
    stats,
    update(st, cam) {
      const k = forced ?? fogbowK(st.timeOfDay, st.weather ?? 'clear', st.wind ?? 0);
      stats.k = k;
      const on = k > 0.01;
      mesh.visible = on;
      stats.on = on;
      stats.draws = on ? 1 : 0;
      if (!on) return;
      const s = sunVec(st.timeOfDay);
      anti.set(-s.x, -s.y, -s.z);
      mesh.quaternion.setFromUnitVectors(AXIS, anti);
      mesh.position.copy(cam);
      U.uSunCol.value.copy(warm).lerp(white, Math.min(1, Math.max(0, s.y / 0.35))); // a low sun's light is warm
      U.uK.value = k;
    },
  };
}
