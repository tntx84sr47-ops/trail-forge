/**
 * GFX-ZODIACAL (LIVEOPS) — «the zodiacal light». Rules and numbers: zodiacal-model.ts.
 * One additive sky shell (beyond the sky dome, which writes no depth, and inside the stars): along the sun's path from
 * where the sun is below the horizon, a faint pearly cone, its foot dimmed by the air near the horizon. Drawn only while it
 * shows (dark, clear, the moon new or nearly so), none on Low. `?zodiacal=0` off; `window.__tfZodiacal` = {stats, force(k|null)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { ZL, ZODIACAL_GLSL, zodiK, zodiacalOff } from './zodiacal-model';

const VERT = /* glsl */ `
uniform float uR;
varying vec3 vDir;
void main(){
  vDir = position;
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + position*uR, 1.);
}`;

const FRAG = /* glsl */ `
${ZODIACAL_GLSL}
uniform float uK, uA;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  if (d.y < -.01) discard;
  float c = zlCone(d, uA)*smoothstep(-.01, .14, d.y); // the air near the horizon dims its foot
  vec3 col = vec3(.93, .9, .82)*c*uK*${ZL.gain.toFixed(3)};
  if (max(col.r, max(col.g, col.b)) < .0015) discard;
  gl_FragColor = vec4(col, 1.);
}`;

type Stats = { off: boolean; on: boolean; k: number; draws: number };

export type Zodiacal = { stats: Stats; update(st: GameState, moonIllum: number): void };

export function createZodiacal(scene: THREE.Scene): Zodiacal {
  const off = typeof location !== 'undefined' && zodiacalOff(location.search);
  const stats: Stats = { off, on: false, k: 0, draws: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfZodiacal: unknown }).__tfZodiacal = { stats, force: (k: number | null) => { forced = k; } };
  if (off) return { stats, update() {} };

  const U = { uR: { value: 1400 }, uK: { value: 0 }, uA: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
  mesh.name = 'zodiacal';
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  mesh.visible = false;
  mesh.raycast = () => {};
  scene.add(mesh);
  mesh.onBeforeRender = (_r, _s, cam) => {
    U.uR.value = Math.min(1540, ((cam as THREE.PerspectiveCamera).far ?? 1600) * 0.96) * 0.93; // inside the stars (0.97)
  };

  return {
    stats,
    update(st, moonIllum) {
      const k = forced ?? (st.quality === 'low' ? 0 : zodiK(st.timeOfDay, st.weather ?? 'clear', moonIllum));
      stats.k = +k.toFixed(3);
      const on = k > 0.01;
      mesh.visible = on;
      stats.on = on;
      stats.draws = on ? 1 : 0;
      if (!on) return;
      U.uK.value = k;
      U.uA.value = (st.timeOfDay - 0.25) * Math.PI * 2; // the sun's path angle (sky.ts)
    },
  };
}
