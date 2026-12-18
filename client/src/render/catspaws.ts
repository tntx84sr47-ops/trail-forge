/**
 * GFX-CATSPAWS (LIVEOPS) — «wind on the lake». Rules and numbers: catspaws-model.ts.
 * A layer of the one lake overlay (render/lake-overlay.ts, GFX-LAKECOMP: the lake's own geometry, depth texture and sky
 * uniforms by reference; terrain.ts untouched). Premultiplied output:
 * gust patches darken the water, ripples sparkle toward the sun, whitecaps flash white, the glassy dawn calm adds a
 * mirror sheen of the low sky. Hidden on Low and with the battery saver.
 * `?catspaws=0` off; `window.__tfCatspaws` = {stats, force({str, gust, glass}|null)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lakeOverlay } from './lake-overlay';
import { CW, capK, catspawsOff, glassK, patchShare, patchSpeed, patchThreshold } from './catspaws-model';

/** The wind layer of the lake overlay (render/lake-overlay.ts): what this module's own draw used to write. */
const LAYER = /* glsl */ `
uniform float uCwCap, uCwGlass;
vec4 cwLayer(LakeCtx c){
  if (c.depth < ${(CW.minDepth * 0.5).toFixed(3)}) return vec4(0.);
  float fade = (1. - smoothstep(${CW.farLo.toFixed(1)}, ${CW.farHi.toFixed(1)}, c.dist))*smoothstep(${(CW.minDepth * 0.5).toFixed(3)}, ${(CW.minDepth * 1.6).toFixed(3)}, c.depth);
  float graze = 1. - clamp(c.v.y, 0., 1.);
  graze *= graze;
  float pt = c.pt;
  float tex = cwNoise(c.p*vec2(.9, 2.4) + vec2(uTime*1.4, 0.)); // the patch is rougher than the water round it: streaky ripples
  float a = pt*${CW.dark.toFixed(3)}*(.45 + 1.1*tex)*mix(.3, 1., graze)*(.25 + .75*uDay)*fade;
  vec3 col = vec3(0.);
  vec3 sd = normalize(sunDir);
  float toward = pow(max(dot(reflect(-c.v, vec3(0., 1., 0.)), sd), 0.), 6.);
  col += sunColor*smoothstep(.5, .78, cwRipple(c.p, uTime))*pt*toward*uDay*step(0., sd.y)*.9*fade;
  float cap = uCwCap > .001 ? cwCap(c.p, uTime, uCwCap)*smoothstep(${CW.capDepth.toFixed(2)}, ${(CW.capDepth + 1).toFixed(2)}, c.depth)*fade : 0.;
  col += mix(vec3(.45, .5, .56), vec3(.97, .98, 1.), uDay)*cap*.85;
  a += cap*.85;
  col += bottomColor*(uCwGlass*${CW.glassGain.toFixed(3)} + (1. - pt)*smoothstep(0., .2, uShare)*${CW.slick.toFixed(3)})*graze*fade; // calm water mirrors the low sky; so do the slicks between the patches
  float fogF = 1. - exp(-uFogD*uFogD*c.dist*c.dist);
  col *= 1. - fogF;
  a *= 1. - fogF;
  if (a < .002 && max(col.r, max(col.g, col.b)) < .002) return vec4(0.);
  a = clamp(a, 0., 1.);
  return vec4(linearToOutputTexel(vec4(col, a)).rgb, a); // premultiplied, as the own draw wrote it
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

  const ov = lakeOverlay();
  const U = ov.shared; // the gust field (uTravel, uThr, uShare) is shared: the mirrors shake with it
  const L: Record<string, THREE.IUniform> = { uCwCap: { value: 0 }, uCwGlass: { value: 0 } };
  ov.register({ key: 'wind', uniforms: L, glsl: LAYER, fn: 'cwLayer' });
  let last = 0;

  return {
    stats,
    uniforms: U, // the lake overlay's shared uniforms (the gust field lives there)
    update(st, scene) {
      const now = performance.now() / 1000;
      const dt = last ? Math.min(0.25, now - last) : 0;
      last = now;
      const surface = ov.sync(scene);
      if (!surface) { stats.lake = false; ov.setOn('wind', false); return; }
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
      L.uCwCap!.value = cap;
      L.uCwGlass!.value = glass;
      const on = !(st.quality === 'low' || st.batterySaver) && surface.visible && (share > 0.001 || cap > 0.001 || glass > 0.001);
      ov.setOn('wind', on);
      stats.on = on;
      stats.share = +share.toFixed(3);
      stats.cap = +cap.toFixed(3);
      stats.glass = +glass.toFixed(3);
      stats.speed = +speed.toFixed(2);
      stats.draws = 0; // drawn by the one lake overlay (GFX-LAKECOMP)
    },
  };
}
