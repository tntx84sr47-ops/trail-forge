/**
 * GFX-FARLIGHTS (LIVEOPS) — «lights of distant homesteads». Rules and numbers: farlights-model.ts.
 * One Points draw (windows + hamlet glows) on the GFX-HORIZON bands, which it follows like they do (centred on the
 * camera). Reads the horizon's public info (rings, ridge angle, visible) — the horizon's files stay untouched.
 * `?farlights=0` off; `window.__tfFarlights` = {stats}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { type FarLight, farLights, farlightsOff, glowK, litK, ringK, weatherK } from './farlights-model';

const VERT = /* glsl */ `
attribute float aA;
attribute float aSize;
attribute float aSeed;
attribute vec3 aCol;
uniform float uPx, uT;
varying vec3 vCol;
varying float vA;
void main(){
  float tw = 1. + .22*sin(uT*(3. + aSeed*7.) + aSeed*40.)*sin(uT*(1.7 + aSeed*3.) + aSeed*11.); // scintillation
  vA = aA*(aSize > 8. ? 1. : tw);
  vCol = aCol;
  if (vA < .004) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
  gl_PointSize = aSize*uPx;
}`;
const FRAG = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main(){
  vec2 q = gl_PointCoord*2. - 1.;
  float r2 = dot(q, q);
  if (r2 > 1.) discard;
  float a = exp(-r2*3.2)*min(vA*1.7, 1.6);
  gl_FragColor = vec4(vCol*a, 1.);
}`;

type Info = { visible: boolean; rings: number; ridgeAng: number };
type Stats = { off: boolean; lights: number; lit: number; draws: number };

export type FarLights = { stats: Stats; update(st: GameState, horizon: Info, cam: THREE.Vector3): void };

export function createFarLights(scene: THREE.Scene): FarLights {
  const off = typeof location !== 'undefined' && farlightsOff(location.search);
  const stats: Stats = { off, lights: 0, lit: 0, draws: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfFarlights: unknown }).__tfFarlights = { stats };
  if (off) return { stats, update() {} };

  const U = { uPx: { value: 1 }, uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  let pts: THREE.Points | null = null;
  let lights: FarLight[] = [];
  let aA: THREE.BufferAttribute | null = null;
  let key = '';
  const t0 = performance.now();
  let broken = false;

  const build = (seed: number, ridgeAng: number) => {
    if (pts) { scene.remove(pts); pts.geometry.dispose(); }
    lights = farLights(seed, ridgeAng);
    const n = lights.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), sd = new Float32Array(n);
    lights.forEach((l, i) => {
      pos.set([Math.sin(l.ang) * l.r, l.y, Math.cos(l.ang) * l.r], i * 3); // compass angle as GFX-HORIZON: 0 = +z
      col.set(l.col, i * 3);
      size[i] = l.size;
      sd[i] = l.seed;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    aA = new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aA', aA);
    pts = new THREE.Points(g, mat);
    pts.name = 'farlights';
    pts.frustumCulled = false; // round the camera
    pts.renderOrder = 2; // after the horizon bands (1): their depth hides lights behind a nearer band
    pts.raycast = () => {};
    pts.onBeforeRender = (r) => { U.uPx.value = r.getPixelRatio(); };
    scene.add(pts);
    stats.lights = lights.filter((l) => !l.glow).length;
  };

  return {
    stats,
    update(st, horizon, cam) {
      if (broken) return;
      try {
        if (!horizon.visible || horizon.rings === 0) {
          if (pts) pts.visible = false;
          stats.draws = stats.lit = 0;
          return;
        }
        const k = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${horizon.ridgeAng.toFixed(4)}`;
        if (k !== key) { key = k; build(st.seed, horizon.ridgeAng); }
        if (!pts || !aA) return;
        const tod = st.timeOfDay ?? 0.5;
        const wk = weatherK(st.weather);
        const arr = aA.array as Float32Array;
        const share = new Map<number, [number, number]>(); // hamlet → [lit sum, windows]
        let lit = 0, any = false;
        lights.forEach((l, i) => {
          if (l.glow) return;
          const v = litK(l, tod);
          if (l.hamlet >= 0) { const s = share.get(l.hamlet) ?? [0, 0]; s[0] += v; s[1]++; share.set(l.hamlet, s); }
          arr[i] = v * wk * ringK(l.ring);
          if (arr[i]! > 0.01) { lit++; any = true; }
        });
        lights.forEach((l, i) => {
          if (!l.glow) return;
          const s = share.get(l.hamlet) ?? [0, 1];
          arr[i] = glowK(s[0] / s[1]) * wk * ringK(l.ring);
        });
        aA.needsUpdate = true;
        pts.visible = any;
        pts.position.set(cam.x, 0, cam.z);
        U.uT.value = (performance.now() - t0) / 1000;
        stats.lit = lit;
        stats.draws = any ? 1 : 0;
      } catch (err) {
        broken = true;
        if (pts) pts.visible = false;
        console.warn('[farlights] disabled', err);
      }
    },
  };
}
