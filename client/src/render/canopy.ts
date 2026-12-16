import * as THREE from 'three';
import { particleSeeds } from './campfire-fx-model';
import {
  LEAF_AHEAD,
  LEAF_COUNT,
  LEAF_R,
  LEAF_TOP,
  SHAFT_MAX,
  type Quality,
  type Weather,
  canopyOff,
  leafRate,
  pickGaps,
  shaftFor,
  shaftK,
  woodsFactor,
} from './canopy-model';

/**
 * GFX-CANOPY (LIVEOPS) — «light in the woods».
 * C1: up to 9 soft additive light shafts in the gaps between nearby crowns, along the real sun direction, when the
 *     sun is low and the air clear (1 draw). Axial billboards: each shaft turns round its own sun ray to face the camera.
 * C2: falling leaves around the camera in the woods (1 draw, cut-out sprites: no sorting, no blending cost).
 * Trees come from the live `tree-colliders` instances (one per standing tree, v1 and v2), re-read about once a second.
 * `?canopy=0` = off; `window.__tfCanopy` = stats.
 */

const SHAFT_VERT = /* glsl */ `
attribute vec4 aTop;   // xyz top of the shaft, w width
attribute vec2 aLen;   // x length, y seed
uniform vec3 uSun;     // direction TO the sun
varying vec2 vUv;
varying float vDepth, vFwd, vSeed;
void main(){
  vec3 axis = -uSun;
  vec3 p0 = aTop.xyz + axis*(position.y*aLen.x);
  vec3 toCam = normalize(cameraPosition - p0);
  vec3 side = cross(axis, toCam);
  float sl = length(side);
  side = sl > 1e-3 ? side/sl : vec3(1., 0., 0.);
  vec3 w = p0 + side*position.x*aTop.w*mix(.7, 1.3, position.y);
  vec4 mv = viewMatrix*vec4(w, 1.);
  vDepth = -mv.z;
  vUv = vec2(position.x*2., position.y);
  vSeed = aLen.y;
  vFwd = max(0., dot(normalize(w - cameraPosition), uSun));
  gl_Position = projectionMatrix*mv;
}`;

const SHAFT_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uK, uTime;
varying vec2 vUv;
varying float vDepth, vFwd, vSeed;
void main(){
  float across = 1. - smoothstep(.2, 1., abs(vUv.x));
  float along = smoothstep(0., .22, vUv.y)*(1. - smoothstep(.7, 1., vUv.y));
  float flick = .78 + .22*sin(uTime*.33 + vSeed*17. + vUv.y*2.6);
  float range = smoothstep(2.5, 8., vDepth)*(1. - smoothstep(30., 46., vDepth));
  float a = across*across*along*flick*range*uK*(.28 + .95*vFwd*vFwd);
  if (a < .003) discard;
  gl_FragColor = vec4(uColor, min(a, .55));
}`;

const LEAF_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uCam;
uniform vec2 uWind;
uniform float uTime, uGround, uK, uPx, uR, uTop;
varying float vA, vRot, vTumble, vTone;
void main(){
  vec2 base = (aSeed.xy*2. - 1.)*uR;
  vec2 wp = uCam.xz + mod(base - uCam.xz + uR, 2.*uR) - uR;
  float period = 7. + aSeed.z*5.;
  float life = fract(uTime/period + aSeed.w);
  wp += vec2(sin(uTime*1.3 + aSeed.w*20.), cos(uTime*1.1 + aSeed.z*20.))*.55*life + uWind*life*life*2.5;
  float y = uGround + uTop - life*(uTop + .1);
  vec4 mv = viewMatrix*vec4(wp.x, y, wp.y, 1.);
  gl_Position = projectionMatrix*mv;
  float edge = 1. - smoothstep(.8*uR, uR, length(wp - uCam.xz));
  float on = step(aSeed.z, uK);
  vA = on*edge*smoothstep(0., .06, life)*(1. - smoothstep(.9, 1., life));
  gl_PointSize = vA > .01 ? clamp(uPx*.26/max(.6, -mv.z), 2.5, 30.) : 0.;
  vRot = uTime*(1.2 + aSeed.x*2.) + aSeed.y*6.3;
  vTumble = abs(sin(uTime*(1.6 + aSeed.y) + aSeed.x*9.));
  vTone = aSeed.y;
}`;

const LEAF_FRAG = /* glsl */ `
uniform float uLight;
varying float vA, vRot, vTumble, vTone;
void main(){
  vec2 q = gl_PointCoord - .5;
  float c = cos(vRot), s = sin(vRot);
  q = mat2(c, s, -s, c)*q;
  q.y /= max(.18, vTumble);
  float d = q.x*q.x/(.42*.42) + q.y*q.y/(.2*.2);
  if (d > 1. || vA < .5) discard;
  vec3 col = vTone < .3 ? vec3(.55,.62,.2) : vTone < .65 ? vec3(.9,.7,.22) : vTone < .88 ? vec3(.85,.45,.14) : vec3(.6,.38,.2);
  col *= (.35 + .65*uLight)*(.8 + .25*vTumble)*(1. - .25*d);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; woods: number; trees: number; shafts: number; shaftK: number; leaves: number; ms: number };

export type Canopy = {
  stats: Stats;
  update(
    now: number,
    scene: THREE.Scene,
    cam: THREE.Vector3,
    heightAt: (x: number, z: number) => number,
    st: { timeOfDay?: number; weather?: Weather; wind?: number; quality?: string },
  ): void;
};

export function createCanopy(scene: THREE.Scene): Canopy {
  const off = typeof location !== 'undefined' && canopyOff(location.search);
  const stats: Stats = { off, woods: 0, trees: 0, shafts: 0, shaftK: 0, leaves: 0, ms: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfCanopy: Stats }).__tfCanopy = stats;
  if (off) return { stats, update() {} };

  const time = { value: 0 };
  const sunU = { value: new THREE.Vector3(0, 1, 0) };

  // C1 shafts
  const smax = SHAFT_MAX.ultra;
  const sg = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  quad.translate(0, 0.5, 0);
  sg.index = quad.index;
  sg.setAttribute('position', quad.getAttribute('position'));
  const aTop = new THREE.InstancedBufferAttribute(new Float32Array(smax * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const aLen = new THREE.InstancedBufferAttribute(new Float32Array(smax * 2), 2).setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('aTop', aTop);
  sg.setAttribute('aLen', aLen);
  sg.instanceCount = 0;
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uSun: sunU, uColor: { value: new THREE.Color(1, 0.86, 0.62) }, uK: { value: 0 }, uTime: time },
    vertexShader: SHAFT_VERT,
    fragmentShader: SHAFT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const shafts = new THREE.Mesh(sg, shaftMat);
  shafts.name = 'canopy-shafts';
  shafts.frustumCulled = false;
  shafts.renderOrder = 4;
  shafts.raycast = () => {};

  // C2 leaves
  const lmax = LEAF_COUNT.ultra;
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lmax * 3), 3));
  lg.setAttribute('aSeed', new THREE.BufferAttribute(particleSeeds(lmax, 101), 4));
  const leafU = {
    uCam: { value: new THREE.Vector3() },
    uWind: { value: new THREE.Vector2() },
    uTime: time,
    uGround: { value: 0 },
    uK: { value: 0 },
    uPx: { value: 600 },
    uR: { value: LEAF_R },
    uTop: { value: LEAF_TOP },
    uLight: { value: 1 },
  };
  const leafMat = new THREE.ShaderMaterial({ uniforms: leafU, vertexShader: LEAF_VERT, fragmentShader: LEAF_FRAG });
  const leaves = new THREE.Points(lg, leafMat);
  leaves.name = 'canopy-leaves';
  leaves.frustumCulled = false;
  leaves.raycast = () => {};
  const bufSize = new THREE.Vector2();
  const fwd = new THREE.Vector3();
  leaves.onBeforeRender = (renderer, _s, camera) => {
    renderer.getDrawingBufferSize(bufSize);
    leafU.uPx.value = bufSize.y * 0.5 * ((camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] ?? 1.7);
    // the cloud sits ahead of the view (the follow camera looks down at the player): centre it LEAF_AHEAD m forward.
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() > 1e-4) fwd.normalize();
    leafU.uCam.value.set(camera.position.x + fwd.x * LEAF_AHEAD, 0, camera.position.z + fwd.z * LEAF_AHEAD);
  };
  for (const o of [shafts, leaves]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.visible = false;
    scene.add(o);
  }

  let colliders: THREE.InstancedMesh[] = [];
  let sun: THREE.DirectionalLight | null = null;
  let scannedAt = -1e9,
    refreshedAt = -1e9;
  const last = new THREE.Vector3(1e9, 0, 1e9);
  const m4 = new THREE.Matrix4(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  let trees: { x: number; z: number }[] = [];
  let broken = false;

  function scan(): void {
    colliders = [];
    sun = null;
    scene.traverse((o) => {
      const im = o as THREE.InstancedMesh;
      if (im.isInstancedMesh && im.name === 'tree-colliders') colliders.push(im);
      const l = o as THREE.DirectionalLight;
      if (!sun && l.isDirectionalLight && l.castShadow) sun = l;
    });
  }

  function readTrees(cam: THREE.Vector3): void {
    trees = [];
    for (const im of colliders) {
      if (!im.parent) continue;
      im.updateWorldMatrix(true, false);
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m4);
        m4.premultiply(im.matrixWorld);
        const e = m4.elements;
        if (Math.hypot(e[0]!, e[1]!, e[2]!) < 0.01) continue; // felled
        const x = e[12]!,
          z = e[14]!;
        if (Math.abs(x - cam.x) < 40 && Math.abs(z - cam.z) < 40) trees.push({ x, z });
      }
    }
  }

  return {
    stats,
    update(now, _scene, cam, heightAt, st) {
      if (broken) return;
      try {
        const q = ((st.quality ?? 'high') in SHAFT_MAX ? st.quality : 'high') as Quality;
        const weather = (st.weather ?? 'clear') as Weather;
        time.value = (now / 1000) % 3600;
        if (now - scannedAt > 5000) {
          scannedAt = now;
          scan();
        }
        const moved = Math.hypot(cam.x - last.x, cam.z - last.z);
        const refresh = now - refreshedAt >= 1000 || moved > 4;
        const sl = sun as THREE.DirectionalLight | null;
        let sk = 0;
        if (sl) {
          sl.updateWorldMatrix(true, false);
          sl.target.updateWorldMatrix(true, false);
          sunU.value.subVectors(a.setFromMatrixPosition(sl.matrixWorld), b.setFromMatrixPosition(sl.target.matrixWorld)).normalize();
          sk = shaftK(sunU.value.y, sl.intensity, weather);
          (shaftMat.uniforms.uColor!.value as THREE.Color).copy(sl.color).lerp(new THREE.Color(1, 0.8, 0.55), 0.35);
          leafU.uLight.value = Math.min(1, Math.max(0.15, (sl.intensity - 0.4) / 1.8));
        }
        if (refresh) {
          const t0 = performance.now();
          refreshedAt = now;
          last.copy(cam);
          readTrees(cam);
          let n12 = 0;
          for (const t of trees) if ((t.x - cam.x) ** 2 + (t.z - cam.z) ** 2 < 144) n12++;
          stats.trees = n12;
          stats.woods = Math.round(woodsFactor(n12) * 100) / 100;
          let n = 0;
          if (sk > 0.02 && sl) {
            for (const g of pickGaps(trees, cam.x, cam.z, SHAFT_MAX[q])) {
              const sh = shaftFor(g, heightAt(g.x, g.z), sunU.value);
              if (!sh) break;
              aTop.setXYZW(n, sh.top[0], sh.top[1], sh.top[2], 1.3 + ((g.x * 7.31 + g.z * 3.17) % 1 + 1) % 1);
              aLen.setXY(n, sh.len, ((g.x * 0.37 + g.z * 0.91) % 1 + 1) % 1);
              n++;
            }
          }
          sg.instanceCount = n;
          aTop.needsUpdate = true;
          aLen.needsUpdate = true;
          stats.shafts = n;
          leafU.uGround.value = heightAt(cam.x, cam.z);
          stats.ms = Math.round((performance.now() - t0) * 100) / 100;
        }
        shaftMat.uniforms.uK!.value = sk;
        stats.shaftK = Math.round(sk * 100) / 100;
        shafts.visible = sg.instanceCount > 0 && sk > 0.02;
        const lk = LEAF_COUNT[q] / LEAF_COUNT.ultra;
        const woods = stats.woods;
        leafU.uK.value = woods * lk * leafRate(st.wind ?? 0, weather);
        const w = Math.min(1.5, st.wind ?? 0);
        leafU.uWind.value.set(w, w * 0.3);
        leaves.visible = leafU.uK.value > 0.01;
        stats.leaves = Math.round(leafU.uK.value * lmax);
      } catch (err) {
        broken = true;
        shafts.visible = leaves.visible = false;
        console.warn('[canopy] disabled', err);
      }
    },
  };
}
