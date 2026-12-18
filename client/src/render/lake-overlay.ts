/**
 * GFX-LAKECOMP (LIVEOPS) — one overlay on the lake for all LIVEOPS lake layers.
 * GFX-SHOREMIRROR (the banks mirrored), GFX-FIGUREMIRROR (people and animals mirrored) and GFX-CATSPAWS (wind) used to
 * draw three full-lake overlays: three extra blends on every lake pixel. Now each registers a *layer* — a GLSL function
 * returning its premultiplied colour, already in the output colour space, exactly as its own draw used to write it — and
 * one mesh composes them in the old order (banks, figures, wind) with the same «over» arithmetic the blender did:
 * acc = layer + acc·(1 − layer.a), then the GPU blends acc once (One, OneMinusSrcAlpha). Same image, one draw, one blend.
 * The work the layers shared is done once per pixel: the lake depth, the view, the wind frame, the gust patch and the
 * ripple tilt of the water normal.
 * The mesh reuses the lake's geometry, depth texture and sky uniforms by reference (terrain.ts createWater, WORLD lane,
 * untouched). It is visible while any layer is on. `window.__tfLakeOverlay` = {stats}.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { CATSPAWS_GLSL } from './catspaws-model';
import { SM, tilt } from './shoremirror-model';
import { BAKE_DECODE_GLSL } from './bake-target';

import { LAYER_ON, LAYER_ORDER, composeGlsl, type LayerKey } from './lake-overlay-model';
export { LAYER_ORDER, type LayerKey };

export type LakeLayer = {
  key: LayerKey;
  /** the layer's own uniforms (prefixed names) */
  uniforms: Record<string, THREE.IUniform>;
  /** declarations + `vec4 <fn>(LakeCtx c)` */
  glsl: string;
  fn: string;
  /** e.g. the figure mirror's pass, with the frame's own camera */
  beforeRender?: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, surface: THREE.Mesh) => void;
};

/** What every layer gets: the GLSL context struct, filled once per pixel. */
export const LAKE_CTX_GLSL = /* glsl */ `
struct LakeCtx {
  vec3 W;      // world position on the water
  vec3 v;      // unit, towards the camera
  float dist;  // to the camera (m)
  float depth; // water depth (m)
  vec2 p;      // metres along / across the wind, moved downwind (GFX-CATSPAWS' gust field)
  float pt;    // 0..1 gust patch here
  float tl;    // ripple tilt amplitude (calm base, wind, rain, gust), damped by the pixel footprint
  vec2 g;      // ripple tilt of the water normal (xz), already damped by the pixel footprint
  vec4 uv;     // the projective screen coordinate of the mirrored figures' pass
};`;

const VERT = /* glsl */ `
uniform float uTime, uQ, uRain;
uniform mat4 uFmTexM;
varying vec3 vW;
varying vec4 vUv;
void main(){
  vec4 wp = modelMatrix*vec4(position, 1.);
  vUv = uFmTexM*vec4(wp.xyz, 1.);
  if (uQ > 1.5) {
    float w = sin(wp.x*.23 + uTime*.9)*.5 + sin(wp.z*.31 - uTime*.7 + wp.x*.1)*.5;
    wp.y += w*(.035 + uRain*.03); // the lake's own swell (terrain.ts WATER_VERT), so the overlay rides on it
  }
  vW = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;

export type LakeOverlay = {
  stats: { layers: string; on: string; draws: number; lake: boolean };
  /** shared uniforms the layers read and some write (uTravel, uThr, uShare by the wind layer; uFmTexM by the figures) */
  shared: Record<string, THREE.IUniform>;
  register(layer: LakeLayer): void;
  setOn(key: LayerKey, on: boolean): void;
  /** Find / follow the lake surface; returns it or null. Cheap to call from every layer's update. */
  sync(scene: THREE.Scene): THREE.Mesh | null;
  mesh(): THREE.Mesh | null;
};

let single: LakeOverlay | null = null;

/** The one overlay (the three layer modules share it). */
export function lakeOverlay(): LakeOverlay {
  return (single ??= createLakeOverlay());
}

function createLakeOverlay(): LakeOverlay {
  const stats = { layers: '', on: '', draws: 0, lake: false };
  if (typeof window !== 'undefined') (window as unknown as { __tfLakeOverlay: unknown }).__tfLakeOverlay = { stats };
  const layers = new Map<LayerKey, LakeLayer>();
  const on = new Map<LayerKey, boolean>();
  const shared: Record<string, THREE.IUniform> = {
    uTime: fx.time, uQ: fx.waterQ, uRain: fx.rain, uDay: fx.day, uDir: windU.dir,
    uTravel: { value: 0 }, uThr: { value: 1 }, uShare: { value: 0 }, uTilt: { value: SM.tiltBase }, uFogD: { value: 0 },
    uDepth: { value: null }, uRect: { value: new THREE.Vector4() }, uFmTexM: { value: new THREE.Matrix4() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(1, 1, 1) }, bottomColor: { value: new THREE.Color(0.8, 0.85, 0.9) },
    uOnCaust: { value: 0 }, uOnShore: { value: 0 }, uOnFigure: { value: 0 }, uOnWind: { value: 0 },
  };
  const onU = Object.fromEntries(LAYER_ORDER.map((k) => [k, shared[LAYER_ON[k]]!])) as Record<LayerKey, THREE.IUniform>;
  let mat: THREE.ShaderMaterial | null = null;
  let mesh: THREE.Mesh | null = null;
  let surface: THREE.Mesh | null = null;
  let seekAt = 0;

  const build = (): THREE.ShaderMaterial => {
    const ls = LAYER_ORDER.map((k) => layers.get(k)).filter((l): l is LakeLayer => !!l);
    const uniforms: Record<string, THREE.IUniform> = { ...shared };
    for (const l of ls) Object.assign(uniforms, l.uniforms);
    const FRAG = /* glsl */ `
${CATSPAWS_GLSL}
${LAKE_CTX_GLSL}
${BAKE_DECODE_GLSL}
uniform sampler2D uDepth;
uniform vec4 uRect;
uniform vec2 uDir;
uniform float uTime, uDay, uTravel, uThr, uShare, uTilt, uFogD, uOnCaust, uOnShore, uOnFigure, uOnWind;
uniform vec3 sunDir, sunColor, bottomColor;
varying vec3 vW;
varying vec4 vUv;
${ls.map((l) => l.glsl).join('\n')}
void main(){
  LakeCtx c;
  c.W = vW;
  c.depth = texture2D(uDepth, (vW.xz - uRect.xy)/uRect.z).r*12.;
  if (c.depth < .004) discard;
  vec3 toC = cameraPosition - vW;
  c.dist = length(toC);
  c.v = toC/c.dist;
  vec2 rel = vW.xz - (uRect.xy + uRect.z*.5); // round the lake's centre: a turning wind barely moves the field
  c.p = vec2(dot(rel, uDir) - uTravel, dot(rel, vec2(-uDir.y, uDir.x)));
  c.pt = uShare > .001 ? cwPatch(c.p, uThr) : 0.;
  c.tl = (uTilt + c.pt*${SM.tiltPatch.toFixed(3)})/(1. + c.dist/${SM.footM.toFixed(1)}); // finer than a pixel averages out
  vec2 q = vW.xz*vec2(.7, 1.9) + vec2(uTime*.35, -uTime*.6);
  c.g = vec2(cwNoise(q) - .5, cwNoise(q.yx*1.3 + 5.1) - .5)*2.*c.tl;
  c.uv = vUv;
  vec4 acc = vec4(0.);
  vec4 o;
${composeGlsl(ls)}
  if (acc.a < .002 && max(acc.r, max(acc.g, acc.b)) < .002) discard;
  gl_FragColor = acc;
}`;
    const m = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    stats.layers = ls.map((l) => l.key).join(',');
    return m;
  };

  const refresh = () => {
    const any = LAYER_ORDER.some((k) => on.get(k));
    if (mesh) mesh.visible = any;
    stats.on = LAYER_ORDER.filter((k) => on.get(k)).join(',');
    stats.draws = mesh && any ? 1 : 0;
  };

  const attach = (s: THREE.Mesh) => {
    const su = (s.material as THREE.ShaderMaterial).uniforms;
    for (const k of ['uDepth', 'uRect', 'sunDir', 'sunColor', 'bottomColor']) if (su[k]) shared[k] = su[k]!; // by reference
    mat?.dispose();
    mat = build();
    mesh?.removeFromParent();
    mesh = new THREE.Mesh(s.geometry, mat);
    mesh.name = 'lake-overlay';
    mesh.position.copy(s.position);
    mesh.position.y += 0.015;
    mesh.frustumCulled = false;
    mesh.renderOrder = s.renderOrder + 0.02;
    mesh.raycast = () => {};
    mesh.onBeforeRender = (renderer, scene, camera) => {
      for (const k of LAYER_ORDER) if (on.get(k)) layers.get(k)?.beforeRender?.(renderer, scene as THREE.Scene, camera, s);
    };
    s.parent!.add(mesh);
    surface = s;
    refresh();
  };

  return {
    stats,
    shared,
    register(layer) {
      layers.set(layer.key, layer);
      if (surface) attach(surface); // a late layer rebuilds the shader once
    },
    setOn(key, v) {
      if (on.get(key) === v) return;
      on.set(key, v);
      onU[key].value = v ? 1 : 0;
      refresh();
    },
    sync(scene) {
      if (surface && surface.parent) {
        shared.uTilt!.value = tilt(windU.str.value, fx.rain.value);
        const f = scene.fog as THREE.FogExp2 | null;
        shared.uFogD!.value = f && f.isFogExp2 ? f.density : 0;
        stats.lake = true;
        return surface;
      }
      surface = null;
      stats.lake = false;
      if (mesh) mesh.visible = false;
      const now = performance.now() / 1000;
      if (now < seekAt) return null;
      seekAt = now + 2;
      const s = scene.getObjectByName('water-surface');
      if (!(s instanceof THREE.Mesh) || !(s.material instanceof THREE.ShaderMaterial) || !s.parent) return null;
      attach(s);
      return s;
    },
    mesh: () => mesh,
  };
}
