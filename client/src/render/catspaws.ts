/**
 * GFX-CATSPAWS (LIVEOPS) — «wind on the lake». Rules and numbers: catspaws-model.ts.
 * One overlay draw on the lake: it reuses the lake's own geometry, depth texture and sky uniforms by reference
 * (terrain.ts createWater, WORLD lane, untouched) and lies 2 cm above it, drawn right after it. Premultiplied output:
 * gust patches darken the water, ripples sparkle toward the sun, whitecaps flash white, the glassy dawn calm adds a
 * mirror sheen of the low sky. Hidden on Low and with the battery saver.
 * `?catspaws=0` off; `window.__tfCatspaws` = {stats, force({str, gust, glass}|null)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { CATSPAWS_GLSL, CW, capK, catspawsOff, glassK, patchShare, patchSpeed, patchThreshold } from './catspaws-model';

const VERT = /* glsl */ `
uniform float uTime, uQ, uRain;
varying vec3 vW;
void main(){
  vec4 wp = modelMatrix*vec4(position, 1.);
  if (uQ > 1.5) {
    float w = sin(wp.x*.23 + uTime*.9)*.5 + sin(wp.z*.31 - uTime*.7 + wp.x*.1)*.5;
    wp.y += w*(.035 + uRain*.03); // the lake's own swell (terrain.ts WATER_VERT), so the overlay rides on it
  }
  vW = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;

const FRAG = /* glsl */ `
${CATSPAWS_GLSL}
uniform sampler2D uDepth;
uniform vec4 uRect;
uniform float uTime, uDay, uTravel, uThr, uShare, uCap, uGlass, uFogD;
uniform vec2 uDir;
uniform vec3 sunDir, sunColor, bottomColor;
varying vec3 vW;
void main(){
  vec2 duv = (vW.xz - uRect.xy)/uRect.z;
  float depth = texture2D(uDepth, duv).r*12.;
  if (depth < ${(CW.minDepth * 0.5).toFixed(3)}) discard;
  vec3 toC = cameraPosition - vW;
  float dist = length(toC);
  vec3 v = toC/dist;
  float fade = (1. - smoothstep(${CW.farLo.toFixed(1)}, ${CW.farHi.toFixed(1)}, dist))*smoothstep(${(CW.minDepth * 0.5).toFixed(3)}, ${(CW.minDepth * 1.6).toFixed(3)}, depth);
  vec2 rel = vW.xz - (uRect.xy + uRect.z*.5); // round the lake's centre: a turning wind barely moves the field
  vec2 p = vec2(dot(rel, uDir) - uTravel, dot(rel, vec2(-uDir.y, uDir.x)));
  float graze = 1. - clamp(v.y, 0., 1.);
  graze *= graze;
  float pt = uShare > .001 ? cwPatch(p, uThr) : 0.;
  float tex = cwNoise(p*vec2(.9, 2.4) + vec2(uTime*1.4, 0.)); // the patch is rougher than the water round it: streaky ripples
  float a = pt*${CW.dark.toFixed(3)}*(.45 + 1.1*tex)*mix(.3, 1., graze)*(.25 + .75*uDay)*fade;
  vec3 col = vec3(0.);
  vec3 sd = normalize(sunDir);
  float toward = pow(max(dot(reflect(-v, vec3(0., 1., 0.)), sd), 0.), 6.);
  col += sunColor*smoothstep(.5, .78, cwRipple(p, uTime))*pt*toward*uDay*step(0., sd.y)*.9*fade;
  float cap = uCap > .001 ? cwCap(p, uTime, uCap)*smoothstep(${CW.capDepth.toFixed(2)}, ${(CW.capDepth + 1).toFixed(2)}, depth)*fade : 0.;
  col += mix(vec3(.45, .5, .56), vec3(.97, .98, 1.), uDay)*cap*.85;
  a += cap*.85;
  col += bottomColor*(uGlass*${CW.glassGain.toFixed(3)} + (1. - pt)*smoothstep(0., .2, uShare)*${CW.slick.toFixed(3)})*graze*fade; // calm water mirrors the low sky; so do the slicks between the patches
  float fogF = 1. - exp(-uFogD*uFogD*dist*dist);
  col *= 1. - fogF;
  a *= 1. - fogF;
  if (a < .002 && max(col.r, max(col.g, col.b)) < .002) discard;
  gl_FragColor = vec4(col, clamp(a, 0., 1.));
  #include <colorspace_fragment>
}`;

type Stats = { off: boolean; on: boolean; lake: boolean; share: number; cap: number; glass: number; speed: number; draws: number };
type Force = { str: number; gust: number; glass?: number } | null;

export type Catspaws = { stats: Stats; uniforms: Record<string, THREE.IUniform>; update(st: GameState, scene: THREE.Scene): void };

export function createCatspaws(): Catspaws {
  const off = typeof location !== 'undefined' && catspawsOff(location.search);
  const stats: Stats = { off, on: false, lake: false, share: 0, cap: 0, glass: 0, speed: 0, draws: 0 };
  let forced: Force = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfCatspaws: unknown }).__tfCatspaws = { stats, force: (f: Force) => { forced = f; } };
  if (off) return { stats, uniforms: {}, update() {} };

  const U: Record<string, THREE.IUniform> = {
    uTime: fx.time, uQ: fx.waterQ, uRain: fx.rain, uDay: fx.day, uDir: windU.dir,
    uTravel: { value: 0 }, uThr: { value: 1 }, uShare: { value: 0 }, uCap: { value: 0 }, uGlass: { value: 0 }, uFogD: { value: 0 },
    uDepth: { value: null }, uRect: { value: new THREE.Vector4() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(1, 1, 1) }, bottomColor: { value: new THREE.Color(0.8, 0.85, 0.9) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  let mesh: THREE.Mesh | null = null;
  let surface: THREE.Mesh | null = null;
  let seekAt = 0;
  let last = 0;

  const attach = (s: THREE.Mesh) => {
    const su = (s.material as THREE.ShaderMaterial).uniforms;
    for (const k of ['uDepth', 'uRect', 'sunDir', 'sunColor', 'bottomColor']) if (su[k]) U[k] = su[k]!; // by reference
    mesh?.removeFromParent();
    mesh = new THREE.Mesh(s.geometry, mat);
    mesh.name = 'catspaws';
    mesh.position.copy(s.position);
    mesh.position.y += 0.02;
    mesh.frustumCulled = false;
    mesh.renderOrder = s.renderOrder + 0.05;
    mesh.raycast = () => {};
    s.parent!.add(mesh);
    surface = s;
  };

  return {
    stats,
    uniforms: U, // GFX-SHOREMIRROR reads the gust field (uDir, uTravel, uThr, uShare)
    update(st, scene) {
      const now = performance.now() / 1000;
      const dt = last ? Math.min(0.25, now - last) : 0;
      last = now;
      if (!surface || !surface.parent) {
        surface = null;
        if (mesh) mesh.visible = false;
        if (now < seekAt) { stats.lake = false; return; }
        seekAt = now + 2;
        const s = scene.getObjectByName('water-surface');
        if (!(s instanceof THREE.Mesh) || !(s.material instanceof THREE.ShaderMaterial) || !s.parent) { stats.lake = false; return; }
        attach(s);
      }
      stats.lake = true;
      const weather = st.weather ?? 'clear';
      const str = forced?.str ?? windU.str.value;
      const gust = forced?.gust ?? windU.gust.value;
      const share = patchShare(str, gust, fx.rain.value);
      const cap = capK(str, weather);
      const glass = forced?.glass ?? glassK(st.timeOfDay, str, weather);
      const speed = patchSpeed(str, gust);
      U.uTravel!.value = (U.uTravel!.value + speed * dt) % 1e5;
      U.uShare!.value = share;
      U.uThr!.value = patchThreshold(share);
      U.uCap!.value = cap;
      U.uGlass!.value = glass;
      const f = scene.fog as THREE.FogExp2 | null;
      U.uFogD!.value = f && f.isFogExp2 ? f.density : 0;
      const on = !(st.quality === 'low' || st.batterySaver) && surface!.visible && (share > 0.001 || cap > 0.001 || glass > 0.001);
      mesh!.visible = on;
      stats.on = on;
      stats.share = +share.toFixed(3);
      stats.cap = +cap.toFixed(3);
      stats.glass = +glass.toFixed(3);
      stats.speed = +speed.toFixed(2);
      stats.draws = on ? 1 : 0;
    },
  };
}
