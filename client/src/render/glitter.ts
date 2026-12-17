import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { mistEnv } from './mist-env.ts';
import { windU } from './wind';
import { type WaterField, waterField } from './waterlife-model';
import { bodyDir } from './halos-model';
import { illum, moonAge } from './moon-model';
import { GL, type Weather, fanHalf, fanSheets, glitterOff, roadColor, slopeVar, sourceK, windMs } from './glitter-model';

/**
 * GFX-GLITTER (LIVEOPS) — G1 the sun road: the glitter of open water (lake, rivers, pools) toward a low sun, from the
 * Cox–Munk facet statistics, each glint flashing on its own; G2 the moon road at night by the moon's phase; G3 the wind
 * widens and breaks it. One additive fan mesh from the camera toward the sun / moon, lying on the water surface (the
 * lake's level, or the nearby river / pool sheets), depth-tested so banks hide it; 0 lights; none on Low, in rain or in a
 * storm. `?glitter=0` off; `window.__tfGlitter` = {stats, force({k, wind})}.
 */

const VERT = /* glsl */ `
uniform vec3 uEye;
uniform float uAz, uHalf;
uniform vec4 uLake;
uniform vec4 uS[${GL.sheets}];
uniform float uN;
varying vec3 vP;
varying float vEdge, vLake;
void main(){
  float a = uAz + position.x*uHalf;
  float r = ${GL.near.toFixed(1)}*pow(${(GL.far / GL.near).toFixed(1)}, position.y);
  vec2 xz = uEye.xz + vec2(cos(a), sin(a))*r;
  float y = -1e4;
  vLake = 0.;
  if (uLake.w > 0. && length(xz - uLake.xy) < uLake.w) { y = uLake.z; vLake = 1.; }
  else {
    float sw = 0., sy = 0.;
    for (int i = 0; i < ${GL.sheets}; i++) {
      if (float(i) >= uN) break;
      vec4 s = uS[i];
      float d = length(xz - s.xy);
      if (d > s.w*2.2 + 4.) continue;
      float k = 1./(d*d + 1.);
      sw += k; sy += k*s.z;
    }
    if (sw > 0.) y = sy/sw;
  }
  vP = vec3(xz.x, y + .06 + r*(vLake > .5 ? .003 : .001), xz.y); // lifted a hair more with distance: grazing views must not lose it in the water's depth
  vEdge = position.x;
  gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.);
}`;

const FRAG = /* glsl */ `
uniform vec3 uEye, uL, uCol;
uniform float uK, uSig2, uT;
uniform sampler2D uMask;
uniform vec4 uMaskBox; // x0, z0, 1/size x, 1/size z
varying vec3 vP;
varying float vEdge, vLake;
float h(vec2 c, float s){ return fract(sin(dot(c, vec2(127.1, 311.7)) + s*74.7)*43758.5453); }
void main(){
  if (vP.y < -1e3) discard;
  float wet = vLake > .5 ? texture2D(uMask, (vP.xz - uMaskBox.xy)*uMaskBox.zw).r : 1.; // the lake's real outline
  if (wet < .5) discard;
  vec3 v = normalize(uEye - vP);
  float d = length(uEye.xz - vP.xz);
  // the facet tilt that mirrors the light into the eye, against the wind's slope spread (Cox–Munk)
  vec3 hv = normalize(v + uL);
  float hy = max(hv.y, .02);
  float tan2 = (1. - hy*hy)/(hy*hy);
  float c0 = max(dot(v, hv), 0.);
  float g = exp(-tan2/uSig2)*(.25 + .75*(.02 + .98*pow(1. - c0, 5.)));
  // the glints: each small patch of water flashes on its own; far off they melt into one glow
  float cell = ${GL.cell.toFixed(2)}*(1. + d*.035);
  vec2 q = vP.xz/cell, c = floor(q), f = fract(q) - .5 - .3*(vec2(h(c, 1.), h(c, 2.)) - .5);
  float spot = exp(-dot(f, f)*22.);
  float fl = pow(max(0., sin(uT*(2.5 + h(c, 3.)*5.) + h(c, 4.)*6.283)), 10.);
  // wave crests across the road, drifting
  float crest = .65 + .35*sin(dot(vP.xz, vec2(.9, .55)) + uT*1.7 + 3.*h(floor(vP.xz*.2), 5.));
  float far = smoothstep(25., 150., d);
  float sp = mix(spot*fl*12. + .45*crest*crest, 1.3*crest, far);
  float edge = 1. - smoothstep(.7, 1., abs(vEdge));
  float I = g*sp*uK*edge*smoothstep(${GL.near.toFixed(1)}, ${(GL.near + 3).toFixed(1)}, d);
  if (I < .003) discard;
  gl_FragColor = vec4(uCol*min(I*3., 4.), 1.); // additive light
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; k: number; moon: boolean; sheets: number; lake: boolean; sigma2: number };
type Force = { k?: number; wind?: number } | null;

export type Glitter = { stats: Stats; update(st: GameState): void };

function fanGeometry(): THREE.BufferGeometry {
  const A = GL.across, B = GL.along;
  const pos = new Float32Array((A + 1) * (B + 1) * 3);
  const idx: number[] = [];
  for (let j = 0; j <= B; j++)
    for (let i = 0; i <= A; i++) {
      const k = (j * (A + 1) + i) * 3;
      pos[k] = (i / A) * 2 - 1;
      pos[k + 1] = j / B;
      pos[k + 2] = 0;
    }
  for (let j = 0; j < B; j++)
    for (let i = 0; i < A; i++) {
      const a = j * (A + 1) + i, b = a + 1, c = a + A + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function createGlitter(scene: THREE.Scene): Glitter {
  const off = typeof location !== 'undefined' && glitterOff(location.search);
  const stats: Stats = { off, k: 0, moon: false, sheets: 0, lake: false, sigma2: 0 };
  let forced: Force = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfGlitter: unknown }).__tfGlitter = { stats, force: (f: Force) => (forced = f) };
  if (off) return { stats, update() {} };
  const U = {
    uEye: { value: new THREE.Vector3() },
    uAz: { value: 0 },
    uHalf: { value: 0.3 },
    uLake: { value: new THREE.Vector4() },
    uS: { value: Array.from({ length: GL.sheets }, () => new THREE.Vector4()) },
    uN: { value: 0 },
    uL: { value: new THREE.Vector3(1, 0.1, 0) },
    uCol: { value: new THREE.Color(1, 0.8, 0.5) },
    uK: { value: 0 },
    uSig2: { value: 0.02 },
    uT: { value: 0 },
    uMask: { value: null as THREE.Texture | null },
    uMaskBox: { value: new THREE.Vector4() },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  mat.polygonOffset = true; // a decal on the water: win the depth test against the surface it lies on
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -2;
  const mesh = new THREE.Mesh(fanGeometry(), mat);
  mesh.name = 'glitter';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.raycast = () => {};
  mesh.onBeforeRender = (_r, _s, cam) => {
    U.uEye.value.copy(cam.position);
  };
  scene.add(mesh);
  let field: WaterField | null = null;
  let lake: { x: number; z: number; level: number; radius: number } | null = null;
  let fieldKey = '';
  let at = { x: 1e9, z: 1e9, az: 1e9 };
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  let broken = false;
  return {
    stats,
    update(st) {
      if (broken) return;
      try {
        const tod = st.timeOfDay ?? 0.5;
        const sunSin = Math.sin((tod - 0.25) * Math.PI * 2);
        const src = sourceK(sunSin, illum(moonAge(st.simTime ?? 0)), (st.weather ?? 'clear') as Weather);
        const k = forced?.k ?? src.k;
        stats.k = Math.round(k * 100) / 100;
        stats.moon = src.moon;
        if (k < 0.01 || st.quality === 'low') {
          mesh.visible = false;
          return;
        }
        const key = `${st.worldV}|${st.seed}|${st.mapId}`;
        if (key !== fieldKey) {
          fieldKey = key;
          const env = mistEnv(st);
          field = env ? waterField({ ...env, lake: null }) : null;
          lake = env?.lake ? { x: env.lake.x, z: env.lake.z, level: env.lake.level, radius: env.lake.radius } : null;
          if (env?.lake) {
            // the lake's outline as a small mask (the shader's circle is only a bound)
            const L = env.lake, R = L.radius * 1.1, N = GL.mask;
            const data = new Uint8Array(N * N);
            for (let j = 0; j < N; j++)
              for (let i = 0; i < N; i++) data[j * N + i] = L.inLake(L.x - R + ((i + 0.5) / N) * 2 * R, L.z - R + ((j + 0.5) / N) * 2 * R) ? 255 : 0;
            const tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
            tex.magFilter = tex.minFilter = THREE.LinearFilter;
            tex.needsUpdate = true;
            U.uMask.value?.dispose();
            U.uMask.value = tex;
            U.uMaskBox.value.set(L.x - R, L.z - R, 1 / (2 * R), 1 / (2 * R));
          }
          at = { x: 1e9, z: 1e9, az: 1e9 };
        }
        const b = bodyDir(tod).d;
        const az = Math.atan2(b[2], b[0]);
        const spread = fanHalf(b[1]);
        const p = st.player.position;
        if (Math.hypot(p.x - at.x, p.z - at.z) > 6 || Math.abs(az - at.az) > 0.05) {
          const sh = field ? fanSheets(field.sheets, p.x, p.z, az, spread) : [];
          sh.forEach((q, i) => U.uS.value[i]!.set(q.x, q.z, q.y, q.r));
          U.uN.value = sh.length;
          stats.sheets = sh.length;
          at = { x: p.x, z: p.z, az };
        }
        const lakeNear = !!lake && Math.hypot(lake.x - p.x, lake.z - p.z) - lake.radius < GL.far;
        if (lake && lakeNear) U.uLake.value.set(lake.x, lake.z, lake.level, lake.radius * 1.08);
        else U.uLake.value.set(0, 0, 0, 0);
        stats.lake = lakeNear;
        mesh.visible = lakeNear || U.uN.value > 0;
        if (!mesh.visible) return;
        U.uAz.value = az;
        U.uHalf.value = spread;
        U.uL.value.set(b[0], b[1], b[2]);
        const c = roadColor(b[1], src.moon);
        U.uCol.value.setRGB(c[0], c[1], c[2]);
        U.uK.value = k;
        const s2 = slopeVar(forced?.wind ?? windMs(windU.str.value));
        U.uSig2.value = s2;
        stats.sigma2 = Math.round(s2 * 1e4) / 1e4;
        U.uT.value = ((typeof performance !== 'undefined' ? performance.now() : 0) - t0) / 1000;
      } catch (err) {
        broken = true;
        mesh.visible = false;
        console.warn('[glitter] disabled', err);
      }
    },
  };
}
