/**
 * GFX-SHOREMIRROR (LIVEOPS) — «the banks mirrored in the lake». Rules and numbers: shoremirror-model.ts.
 * A top-down bake of the land round the lake (render/bake-target.ts: orthographic colour + depth, keyed like the screen
 * so nothing compiles twice; near the lake in clear daylight, again at most every 90 s, right after a frame so it never
 * shows) gives heights and colours. As a layer of the one lake overlay (render/lake-overlay.ts, GFX-LAKECOMP; terrain.ts
 * untouched) each pixel follows its reflected ray over it and lays the bank's colour on the water by the Fresnel law,
 * under the figures and the gust patches.
 * Hidden on Low and with the battery saver. `?shoremirror=0` off; `window.__tfShoremirror` = {stats, bake(), dump()}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { createBakeTarget } from './bake-target';
import { lakeOverlay } from './lake-overlay';
import { SHOREMIRROR_GLSL, SM, lightScale, shoremirrorOff, wantBake } from './shoremirror-model';

/** The banks layer of the lake overlay: what this module's own draw used to write. */
const LAYER = /* glsl */ `
uniform sampler2D uSmBakeC, uSmBakeD;
uniform vec4 uSmBox;
uniform vec2 uSmNF;
uniform float uSmWaterY, uSmLight;
float smH(vec2 q){
  vec2 uv = vec2((q.x - uSmBox.x)/uSmBox.z, 1. - (q.y - uSmBox.y)/uSmBox.z);
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return -1e3;
  float d = texture2D(uSmBakeD, uv).r;
  return uSmBox.w - (uSmNF.x + d*(uSmNF.y - uSmNF.x)) - uSmWaterY;
}
${SHOREMIRROR_GLSL}
vec4 smLayer(LakeCtx c){
  vec3 n = normalize(vec3(-c.g.x, 1., -c.g.y));
  vec3 r = reflect(-c.v, n);
  if (r.y < .002) return vec4(0.);
  float hl = length(r.xz);
  vec2 hd = r.xz/max(hl, 1e-4);
  float tanE = r.y/max(hl, 1e-4);
  vec2 tr = smTrace(c.W.xz, hd, tanE, ${SM.edge.toFixed(4)} + c.tl);
  if (tr.y <= 0.) return vec4(0.);
  float s = tr.x;
  vec2 hq = c.W.xz + hd*s;
  vec3 col = bakeDecode(texture2D(uSmBakeC, vec2((hq.x - uSmBox.x)/uSmBox.z, 1. - (hq.y - uSmBox.y)/uSmBox.z)).rgb)*uSmLight; // already tone-mapped
  float cv = max(dot(n, c.v), 0.);
  float F = .02 + .98*pow(1. - cv, 5.);
  float path = c.dist + s/max(cos(atan(tanE)), .05);
  float a = tr.y*clamp(F + ${SM.fresAdd.toFixed(3)}, 0., 1.)*${SM.gain.toFixed(3)}*smoothstep(0., .3, c.depth)*(1. - smoothstep(${SM.farLo.toFixed(1)}, ${SM.farHi.toFixed(1)}, path));
  a *= exp(-uFogD*uFogD*path*path);
  if (a < .003) return vec4(0.);
  return vec4(linearToOutputTexel(vec4(col, 1.)).rgb*a, a);
}`;

type Stats = { warmMs: number; off: boolean; on: boolean; lake: boolean; baked: boolean; bakes: number; bakeMs: number; light: number; tilt: number; draws: number };

export type ShoreMirror = { stats: Stats; update(st: GameState, scene: THREE.Scene, renderer: THREE.WebGLRenderer): void };

/** `_gust` is kept for the hook line's signature: the gust field now lives in the shared lake overlay. */
export function createShoreMirror(_gust?: unknown): ShoreMirror {
  const off = typeof location !== 'undefined' && shoremirrorOff(location.search);
  const stats: Stats = { warmMs: 0, off, on: false, lake: false, baked: false, bakes: 0, bakeMs: 0, light: 0, tilt: 0, draws: 0 };
  let force = false;
  let rdr: THREE.WebGLRenderer | null = null;
  const bt = off ? null : createBakeTarget(SM.res, SM.half, SM.camAbove, SM.below);
  if (typeof window !== 'undefined') (window as unknown as { __tfShoremirror: unknown }).__tfShoremirror = { stats, bake: () => { force = true; }, dump: () => (bt && rdr ? bt.dump(rdr) : '') };
  if (off || !bt) return { stats, update() {} };

  const ov = lakeOverlay();
  const L: Record<string, THREE.IUniform> = {
    uSmBakeC: { value: bt.rt.texture }, uSmBakeD: { value: bt.rt.depthTexture }, uSmBox: { value: bt.box }, uSmNF: { value: bt.nf },
    uSmWaterY: { value: 0 }, uSmLight: { value: 1 },
  };
  ov.register({ key: 'shore', uniforms: L, glsl: LAYER, fn: 'smLayer' });
  let surface: THREE.Mesh | null = null;
  let bakedAt = -1e9;
  let bakeDay = 1;

  return {
    stats,
    update(st, scene, renderer) {
      rdr = renderer;
      const now = performance.now() / 1000;
      const s = ov.sync(scene);
      if (!s) { stats.lake = false; ov.setOn('shore', false); return; }
      if (s !== surface) { surface = s; stats.baked = false; } // a new world's lake: bake again
      stats.lake = true;
      const allowed = !(st.quality === 'low' || st.batterySaver) && s.visible && !!s.parent!.visible;
      const rect = ov.shared.uRect!.value as THREE.Vector4;
      const cx = rect.x + rect.z / 2, cz = rect.y + rect.z / 2;
      const pp = st.player.position;
      const distToLake = Math.hypot(pp.x - cx, pp.z - cz);
      if (allowed && (force || wantBake({ distToLake, day: fx.day.value, weather: st.weather ?? 'clear', sinceBake: now - bakedAt, baked: stats.baked }))) {
        if (bt.bake(scene, renderer, cx, cz, s.position.y) === 'baked') {
          force = false;
          bakedAt = now;
          bakeDay = fx.day.value;
          L.uSmWaterY!.value = s.position.y;
          stats.baked = true;
        }
        stats.bakes = bt.stats.bakes;
        stats.bakeMs = bt.stats.bakeMs;
        stats.warmMs = bt.stats.warmMs;
      }
      L.uSmLight!.value = lightScale(fx.day.value, bakeDay);
      const on = allowed && stats.baked;
      ov.setOn('shore', on);
      stats.on = on;
      stats.light = +(L.uSmLight!.value as number).toFixed(3);
      stats.tilt = +(ov.shared.uTilt!.value as number).toFixed(3);
      stats.draws = 0; // drawn by the one lake overlay (GFX-LAKECOMP)
    },
  };
}
