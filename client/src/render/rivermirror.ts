/**
 * GFX-RIVERMIRROR (LIVEOPS) — «the rivers mirror their banks». Rules and numbers: rivermirror-model.ts.
 * A top-down bake round the player (render/bake-target.ts: screen-keyed, no second compile) gives absolute heights and
 * colours; one overlay draw on the v2 rivers (world2-rivers' own geometry by reference: its flow uv and bank edge;
 * rivers-mesh.ts untouched) marches each pixel's reflected ray from its own water height and lays the bank's colour on
 * the river by Fresnel, shaken by the current in the middle, clearer by the banks, off on the foam line.
 * Hidden on Low and with the battery saver. `?rivermirror=0` off; `window.__tfRivermirror` = {stats, bake(), dump()}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { CATSPAWS_GLSL } from './catspaws-model';
import { lightScale } from './shoremirror-model';
import { BAKE_DECODE_GLSL, createBakeTarget } from './bake-target';
import { RIVERMIRROR_GLSL, RM, rivermirrorOff, wantBake } from './rivermirror-model';
import { CA, CAUSTICS_GLSL, causticsOff, steep, sunK } from './caustics-model'; // GFX-CAUSTICS: the sun's net on the river bed
import { lakeOverlay } from './lake-overlay';

const VERT = /* glsl */ `
attribute float aEdge;
varying vec2 vUv;
varying float vEdge;
varying vec3 vW;
void main(){
  vUv = uv;
  vEdge = aEdge;
  vec4 wp = modelMatrix*vec4(position, 1.);
  vW = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;

const FRAG = /* glsl */ `
${CATSPAWS_GLSL}
${BAKE_DECODE_GLSL}
uniform sampler2D uBakeC, uBakeD;
uniform vec4 uBox;
uniform vec2 uNF;
uniform float uTime, uLight, uFogD, uStr, uRainK;
varying vec2 vUv;
varying float vEdge;
varying vec3 vW;
float gY;
vec2 rmUV(vec2 q){ return vec2((q.x - uBox.x)/uBox.z, 1. - (q.y - uBox.y)/uBox.z); }
float rmH(vec2 q){
  vec2 uv = rmUV(q);
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return -1e3;
  return uBox.w - (uNF.x + texture2D(uBakeD, uv).r*(uNF.y - uNF.x)) - gY;
}
${RIVERMIRROR_GLSL}
${CAUSTICS_GLSL}
uniform float uCaK, uCaS, uCaPx;
uniform vec2 uCaO, uCaDir;
void main(){
  float ae = abs(vEdge);
  if (ae > ${RM.foamEdge.toFixed(2)} + .1) discard;
  vec2 bu = rmUV(vW.xz);
  float m = min(min(bu.x, bu.y), min(1. - bu.x, 1. - bu.y))*uBox.z;
  float inside = clamp((m - 10.)/40., 0., 1.); // fade out before the bake's edge
  #if RM_DBG == 1
  gl_FragColor = vec4(1., 0., 0., 1.); return;
  #endif
  if (inside <= 0.) discard;
  gY = vW.y;
  vec3 toC = cameraPosition - vW;
  float dist = length(toC);
  vec3 v = toC/dist;
  float centre = 1. - ae;
  float tl = (${RM.tiltBank.toFixed(3)} + ${RM.tiltFlow.toFixed(3)}*centre + ${RM.tiltStr.toFixed(3)}*uStr + ${RM.tiltRain.toFixed(3)}*uRainK)/(1. + dist/${RM.footM.toFixed(1)});
  // ripples carried downstream by the current (v runs downstream, as the river's own streaks)
  vec2 a = vec2(vUv.x*2.3, vUv.y*1.6 - uTime*.55);
  vec2 g = vec2(cwNoise(a) - .5, cwNoise(a*1.7 + 4.3) - .5)*2.*tl;
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  vec3 r = reflect(-v, n);
  r.y = max(r.y, .002);
  float hl = length(r.xz);
  vec2 tr = rmTrace(vW.xz, r.xz/max(hl, 1e-4), r.y/max(hl, 1e-4), ${RM.edge.toFixed(4)} + tl);
  #if RM_DBG == 2
  gl_FragColor = vec4(tr.y, inside, clamp(rmH(vW.xz + r.xz/max(hl, 1e-4)*3.)*.2 + .5, 0., 1.), 1.); return;
  #endif
  vec4 o = vec4(0.);
  if (tr.y > 0.) {
  vec2 hq = vW.xz + r.xz/max(hl, 1e-4)*tr.x;
  vec3 col = bakeDecode(texture2D(uBakeC, rmUV(hq)).rgb)*uLight;
  // the river shader mirrors its flat sky with .04 + .6(1 - v.y)^4 (rivers-mesh.ts): the bank takes that sky's place
  float F = max(.02 + .98*pow(1. - max(dot(n, v), 0.), 5.), .04 + .6*pow(1. - max(v.y, 0.), 4.));
  float path = dist + tr.x*sqrt(1. + (r.y/max(hl, 1e-4))*(r.y/max(hl, 1e-4)));
  float al = tr.y*clamp(F + ${RM.fresAdd.toFixed(3)}, 0., 1.)*${RM.gain.toFixed(3)}*inside;
  al *= (1. - smoothstep(${RM.foamEdge.toFixed(2)}, ${RM.foamEdge.toFixed(2)} + .1, ae))*(1. - smoothstep(${RM.farLo.toFixed(1)}, ${RM.farHi.toFixed(1)}, path));
  al *= exp(-uFogD*uFogD*path*path);
  o = vec4(linearToOutputTexel(vec4(col, 1.)).rgb*al, al);
  }
  // GFX-CAUSTICS: the sun's net on the bed (depth from the bake: the river itself is not in it), under the reflection
  if (uCaK > .002 && dist < ${CA.farHi.toFixed(1)}) {
    float d0 = -rmH(vW.xz);
    if (d0 > ${CA.dLo.toFixed(3)} && d0 < ${CA.dHi.toFixed(3)}) {
      vec3 rd = refract(-v, n, ${(1 / CA.n).toFixed(4)});
      vec2 bed = vW.xz + rd.xz/max(-rd.y, .25)*d0;
      float D = clamp(-rmH(bed), 0., ${CA.dHi.toFixed(3)});
      // the ripples run with the wind (a per-pixel flow direction would jitter the far phases into noise)
      float I = caI(bed - uCaO, uTime, D, uCaS, uCaDir, dist*uCaPx/max(v.y, .2));
      float aw = mix(.55, .9, centre); // the river's own opacity (rivers-mesh.ts)
      float k = uCaK*(1. - aw)*exp(-${CA.absorb.toFixed(3)}*D*(2. + 1./max(v.y, .2)))*inside
        *smoothstep(${CA.dLo.toFixed(3)}, ${CA.dIn.toFixed(3)}, D)*(1. - smoothstep(${CA.dOut.toFixed(3)}, ${CA.dHi.toFixed(3)}, D))
        *(1. - smoothstep(${CA.farLo.toFixed(1)}, ${CA.farHi.toFixed(1)}, dist));
      vec4 cs = vec4(vec3(.96, 1., .9)*${CA.gain.toFixed(3)}*max(I - 1., 0.)*k, ${CA.dark.toFixed(3)}*max(1. - I, 0.)*k);
      o = o + cs*(1. - o.a);
    }
  }
  if (o.a < .003 && max(o.r, max(o.g, o.b)) < .003) discard;
  gl_FragColor = o;
}`;

type Stats = { off: boolean; on: boolean; river: boolean; distToRiver: number; baked: boolean; bakes: number; bakeMs: number; warmMs: number; light: number; draws: number };

export type RiverMirror = { stats: Stats; update(st: GameState, scene: THREE.Scene, renderer: THREE.WebGLRenderer): void };

export function createRiverMirror(): RiverMirror {
  const off = typeof location !== 'undefined' && rivermirrorOff(location.search);
  const stats: Stats = { off, on: false, river: false, distToRiver: 1e9, baked: false, bakes: 0, bakeMs: 0, warmMs: 0, light: 0, draws: 0 };
  let force = false;
  let mat: THREE.ShaderMaterial | null = null;
  let rdr: THREE.WebGLRenderer | null = null;
  const bt = off ? null : createBakeTarget(RM.res, RM.half, RM.above, RM.below);
  if (typeof window !== 'undefined') (window as unknown as { __tfRivermirror: unknown }).__tfRivermirror = { stats, bake: () => { force = true; }, dump: () => (bt && rdr ? bt.dump(rdr) : ''), dbg: (k: number) => { if (!mat) return; mat.defines = { RM_DBG: k }; mat.blending = k ? THREE.NormalBlending : THREE.CustomBlending; mat.needsUpdate = true; } };
  if (off || !bt) return { stats, update() {} };

  const U: Record<string, THREE.IUniform> = {
    uTime: fx.time, uBakeC: { value: bt.rt.texture }, uBakeD: { value: bt.rt.depthTexture }, uBox: { value: bt.box }, uNF: { value: bt.nf },
    uLight: { value: 1 }, uFogD: { value: 0 }, uStr: { value: 0 }, uRainK: { value: 0 },
    uCaK: { value: 0 }, uCaS: { value: CA.sLo }, uCaPx: { value: 0.002 }, uCaO: { value: new THREE.Vector2() }, uCaDir: windU.dir,
  };
  const caOff = typeof location !== 'undefined' && causticsOff(location.search);
  const sd = new THREE.Vector3();
  const buf = new THREE.Vector2();
  mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  mat.defines = { RM_DBG: 0 };
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;

  let mesh: THREE.Mesh | null = null;
  let river: THREE.Mesh | null = null;
  let seekAt = 0;
  let distAt = 0;
  let bakedAt = -1e9;
  let bakeDay = 1;
  const centre = { x: 0, z: 0 };

  const attach = (rv: THREE.Mesh) => {
    mesh?.removeFromParent();
    mesh = new THREE.Mesh(rv.geometry, mat!);
    mesh.name = 'rivermirror';
    mesh.position.copy(rv.position);
    mesh.position.y += 0.01;
    mesh.frustumCulled = false;
    mesh.renderOrder = rv.renderOrder + 0.02;
    mesh.raycast = () => {};
    mesh.visible = false;
    mesh.onBeforeRender = (renderer, _scene, camera) => { // GFX-CAUSTICS: one pixel's angle, this frame
      const cam = camera as THREE.PerspectiveCamera;
      renderer.getDrawingBufferSize(buf);
      U.uCaPx!.value = cam.isPerspectiveCamera ? (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / Math.max(buf.y, 1) : 0.002;
    };
    rv.parent!.add(mesh);
    river = rv;
    stats.baked = false;
  };

  /** Nearest river vertex to (x, z), every 4th vertex (the ribbon has two per point). */
  const nearestRiver = (x: number, z: number): number => {
    const p = river!.geometry.getAttribute('position') as THREE.BufferAttribute;
    let best = 1e18;
    for (let i = 0; i < p.count; i += 4) {
      const dx = p.getX(i) - x, dz = p.getZ(i) - z;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  };

  return {
    stats,
    update(st, scene, renderer) {
      rdr = renderer;
      const now = performance.now() / 1000;
      if (!river || !river.parent) {
        river = null;
        if (mesh) mesh.visible = false;
        stats.river = false;
        if (now < seekAt) return;
        seekAt = now + 2;
        const rv = scene.getObjectByName('world2-rivers');
        if (!(rv instanceof THREE.Mesh) || !rv.parent) return;
        attach(rv);
      }
      stats.river = true;
      const rv = river!;
      const pp = st.player.position;
      if (now >= distAt) { distAt = now + 2; stats.distToRiver = Math.round(nearestRiver(pp.x, pp.z)); }
      const allowed = !(st.quality === 'low' || st.batterySaver) && rv.visible && !!rv.parent!.visible;
      const moved = Math.hypot(pp.x - centre.x, pp.z - centre.z);
      if (allowed && (force || wantBake({ distToRiver: stats.distToRiver, day: fx.day.value, weather: st.weather ?? 'clear', sinceBake: now - bakedAt, baked: stats.baked, moved }))) {
        if (bt.bake(scene, renderer, pp.x, pp.z, pp.y) === 'baked') {
          force = false;
          bakedAt = now;
          bakeDay = fx.day.value;
          centre.x = pp.x;
          centre.z = pp.z;
          stats.baked = true;
        }
        stats.bakes = bt.stats.bakes;
        stats.bakeMs = bt.stats.bakeMs;
        stats.warmMs = bt.stats.warmMs;
      }
      const f = scene.fog as THREE.FogExp2 | null;
      U.uFogD!.value = f && f.isFogExp2 ? f.density : 0;
      U.uLight!.value = lightScale(fx.day.value, bakeDay);
      U.uStr!.value = windU.str.value;
      U.uRainK!.value = fx.rain.value;
      sd.copy(lakeOverlay().shared.sunDir!.value as THREE.Vector3).normalize(); // the sky's sun (by reference from the lake)
      U.uCaK!.value = caOff ? 0 : sunK(sd.y, fx.day.value, st.weather ?? 'clear');
      U.uCaS!.value = steep(windU.str.value);
      (U.uCaO!.value as THREE.Vector2).set(Math.round(pp.x / CA.originM) * CA.originM, Math.round(pp.z / CA.originM) * CA.originM); // float precision
      const on = allowed && stats.baked && stats.distToRiver < RM.half;
      mesh!.visible = on;
      stats.on = on;
      stats.light = +(U.uLight!.value as number).toFixed(3);
      stats.draws = on ? 1 : 0;
    },
  };
}
