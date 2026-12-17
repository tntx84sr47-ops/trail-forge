/**
 * GFX-FARSMOKE (LIVEOPS) — «hearth smoke over the distant hamlets by day». Rules and numbers: farsmoke-model.ts.
 * One draw: a quad per plume on the GFX-HORIZON bands (following the camera like them), turned to the camera round the
 * vertical; the wind (from the west) bends every plume east, projected onto each quad's own sideways axis.
 * Reads horizon.info only. `?farsmoke=0` off; `window.__tfFarsmoke` = {stats}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { FS, PLUME_GLSL, type Plume, farsmokeOff, lean, plumes, smokeK, weatherSmoke } from './farsmoke-model';

const SPAN = 2.7; // the quad's u range (±): room for the bend

const VERT = /* glsl */ `
attribute vec2 aCorner;
attribute float aH, aSeed, aA, aRing;
uniform float uHk, uLean;
varying vec2 vUv;
varying float vA, vSeed, vBend, vRing;
void main(){
  vec3 base = (modelMatrix*vec4(position, 1.)).xyz;
  vec3 to = base - cameraPosition;
  vec3 right = normalize(vec3(to.z, 0., -to.x));
  float h = aH*uHk;
  vec3 p = base + right*aCorner.x*h*.6 + vec3(0., aCorner.y*h, 0.);
  vUv = aCorner; vA = aA; vSeed = aSeed; vRing = aRing;
  vBend = uLean*dot(vec3(1., 0., 0.), right); // the wind blows east: its share along this quad's sideways axis
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
}`;

const FRAG = /* glsl */ `
${PLUME_GLSL}
uniform float uT;
uniform vec3 uSmoke, uFog;
varying vec2 vUv;
varying float vA, vSeed, vBend, vRing;
void main(){
  if (vA < .004) discard;
  float d = fsPlume(vUv.x, vUv.y, vBend, vSeed, uT)*vA;
  if (d < .004) discard;
  vec3 col = mix(uSmoke, uFog, .12 + .14*vRing + .3*vUv.y); // the band's haze, more as it thins out
  gl_FragColor = vec4(col, d);
}`;

type Info = { visible: boolean; rings: number; ridgeAng: number };
type Stats = { off: boolean; plumes: number; smoking: number; draws: number };

export type FarSmoke = { stats: Stats; update(st: GameState, horizon: Info, cam: THREE.Vector3): void };

export function createFarSmoke(scene: THREE.Scene): FarSmoke {
  const off = typeof location !== 'undefined' && farsmokeOff(location.search);
  const stats: Stats = { off, plumes: 0, smoking: 0, draws: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfFarsmoke: unknown }).__tfFarsmoke = { stats };
  if (off) return { stats, update() {} };

  const U = {
    uT: { value: 0 },
    uHk: { value: 1 },
    uLean: { value: 0.5 },
    uSmoke: { value: new THREE.Color(0.8, 0.82, 0.86) },
    uFog: { value: new THREE.Color(0.7, 0.78, 0.86) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }); // the quad turns: either winding
  let mesh: THREE.Mesh | null = null;
  let list: Plume[] = [];
  let aA: THREE.BufferAttribute | null = null;
  let key = '';
  const GREY = new THREE.Color(0.42, 0.44, 0.5); // wood smoke: blue-grey, darker than the bright sky it rises into
  const t0 = performance.now();
  let broken = false;

  const build = (seed: number, ridgeAng: number) => {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    list = plumes(seed, ridgeAng);
    const n = list.length;
    const pos = new Float32Array(n * 12), cor = new Float32Array(n * 8), h = new Float32Array(n * 4), sd = new Float32Array(n * 4), ring = new Float32Array(n * 4);
    const idx: number[] = [];
    const C = [[-SPAN, 0], [SPAN, 0], [SPAN, 1], [-SPAN, 1]];
    list.forEach((p, i) => {
      const x = Math.sin(p.ang) * p.r, z = Math.cos(p.ang) * p.r; // compass angle as GFX-HORIZON: 0 = +z
      for (let k = 0; k < 4; k++) {
        pos.set([x, p.y, z], (i * 4 + k) * 3);
        cor.set(C[k]!, (i * 4 + k) * 2);
        h[i * 4 + k] = p.h;
        sd[i * 4 + k] = p.seed;
        ring[i * 4 + k] = p.ring;
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aCorner', new THREE.BufferAttribute(cor, 2));
    g.setAttribute('aH', new THREE.BufferAttribute(h, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    g.setAttribute('aRing', new THREE.BufferAttribute(ring, 1));
    aA = new THREE.BufferAttribute(new Float32Array(n * 4), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aA', aA);
    g.setIndex(idx);
    mesh = new THREE.Mesh(g, mat);
    mesh.name = 'farsmoke';
    mesh.frustumCulled = false; // round the camera
    mesh.renderOrder = 2; // after the horizon bands (1)
    mesh.raycast = () => {};
    scene.add(mesh);
    stats.plumes = n;
  };

  return {
    stats,
    update(st, horizon, cam) {
      if (broken) return;
      try {
        if (!horizon.visible || horizon.rings === 0) {
          if (mesh) mesh.visible = false;
          stats.draws = stats.smoking = 0;
          return;
        }
        const k = `${st.seed}|${st.mapId}|${st.worldV ?? 1}|${horizon.ridgeAng.toFixed(4)}`;
        if (k !== key) { key = k; build(st.seed, horizon.ridgeAng); }
        if (!mesh || !aA) return;
        const tod = st.timeOfDay ?? 0.5;
        const [ws, wh] = weatherSmoke(st.weather);
        const arr = aA.array as Float32Array;
        let smoking = 0;
        list.forEach((p, i) => {
          const v = smokeK(p, tod) * ws * FS.alpha * (p.ring === 0 ? 1 : 0.85);
          arr.fill(v, i * 4, i * 4 + 4);
          if (v > 0.01) smoking++;
        });
        aA.needsUpdate = true;
        mesh.visible = smoking > 0;
        mesh.position.set(cam.x, 0, cam.z);
        U.uT.value = (performance.now() - t0) / 1000;
        U.uHk.value = wh;
        U.uLean.value = lean(st.wind ?? 0.3) * (st.weather === 'rain' ? 1.4 : 1);
        const fog = scene.fog as THREE.Fog | THREE.FogExp2 | null;
        if (fog) U.uFog.value.copy(fog.color);
        U.uSmoke.value.copy(U.uFog.value).lerp(GREY, 0.6);
        stats.smoking = smoking;
        stats.draws = mesh.visible ? 1 : 0;
      } catch (err) {
        broken = true;
        if (mesh) mesh.visible = false;
        console.warn('[farsmoke] disabled', err);
      }
    },
  };
}
