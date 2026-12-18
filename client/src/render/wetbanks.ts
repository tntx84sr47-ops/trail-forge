/**
 * GFX-WETBANKS (LIVEOPS) — «wet river banks». Rules and numbers: wetbanks-model.ts (the wetness law of
 * wetshore-model.ts). Along both banks of every v2 river and brook, a strip on the ground at the real waterline (found
 * by marching out from the river line over the carved ground; world/** and rivers-mesh.ts untouched) carries each
 * vertex's height above the local water surface and its distance downstream. The shader darkens the damp band, laps a
 * narrow glossy edge up and back moving downstream, and darkens the whole bank in rain. 1 draw, before the river so the
 * water lies over its underwater edge. Hidden on Low and with the battery saver. `?wetbanks=0` off;
 * `window.__tfWetbanks` = {stats}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';
import { lakeOverlay } from './lake-overlay';
import { WETSHORE_GLSL } from './wetshore-model';
import { WB, lapUp, waterline, wetbanksOff } from './wetbanks-model';

const VERT = /* glsl */ `
attribute float aH;
attribute float aS;
varying float vH;
varying float vS;
varying vec3 vW;
void main(){
  vH = aH;
  vS = aS;
  vec4 wp = modelMatrix*vec4(position, 1.);
  vW = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}`;

const FRAG = /* glsl */ `
${WETSHORE_GLSL}
uniform float uTime, uRain, uDay, uR;
uniform vec3 sunDir, sunColor, bottomColor;
varying float vH;
varying float vS;
varying vec3 vW;
float wbHash(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){
  if (vH < -.03) discard;
  float dist = length(cameraPosition - vW);
  float far = 1. - smoothstep(${WB.farLo.toFixed(1)}, ${WB.farHi.toFixed(1)}, dist);
  if (far <= 0.) discard;
  // the wavelets run downstream along the bank
  float ph = fract(-vS/${WB.waveM.toFixed(2)} + .2*sin(vS*.13));
  float R = uR*(.7 + .6*wbHash(floor(uTime/${WB.period.toFixed(2)} + ph) + floor(vS/9.)));
  vec3 w = wsWet(max(vH, 0.), uTime, R, ${WB.period.toFixed(2)}, ph, uRain);
  vec3 v = normalize(cameraPosition - vW);
  float F = .02 + .98*pow(1. - max(v.y, 0.), 5.);
  vec3 r = reflect(-v, vec3(0., 1., 0.));
  vec3 sky = bottomColor*(.35 + .65*uDay) + sunColor*pow(max(dot(r, normalize(sunDir)), 0.), 220.)*2.*uDay;
  float aS = w.x*clamp(F + .12, 0., 1.)*${WB.gloss.toFixed(3)}*smoothstep(.0, .01, vH);
  float hw = ${WB.highK.toFixed(3)}*(1. - smoothstep(${WB.highLo.toFixed(3)}, ${WB.highHi.toFixed(3)}, vH)); // the recent high water
  float aD = max(w.y, hw)*${WB.dark.toFixed(3)}*smoothstep(-.03, .0, vH);
  float aF = w.z*${WB.foam.toFixed(3)}*smoothstep(.0, .01, vH);
  vec4 o = vec4(0., 0., 0., aD);
  o = vec4(linearToOutputTexel(vec4(sky, 1.)).rgb*aS, aS) + o*(1. - aS);
  o = vec4(linearToOutputTexel(vec4(vec3(.9, .93, .95)*(.4 + .6*uDay), 1.)).rgb*aF, aF) + o*(1. - aF);
  o *= far;
  if (o.a < .004) discard;
  gl_FragColor = o;
}`;

type Stats = { off: boolean; on: boolean; built: boolean; rivers: number; verts: number; gaps: number; draws: number };
export type WetBanks = { stats: Stats; update(st: GameState, scene: THREE.Scene): void };

type RiverLike = { width: number; pts: readonly { x: number; z: number; s: number; surface: number }[] };

/** The two strips along each river's banks. */
export function buildBankStrips(rivers: readonly RiverLike[], heightAt: (x: number, z: number) => number) {
  const pos: number[] = [], hs: number[] = [], ss: number[] = [], idx: number[] = [];
  const rows = WB.rows.length;
  let gaps = 0;
  for (const r of rivers) {
    const hw = r.width / 2;
    for (const side of [1, -1]) {
      let prev: { base: number; d: number } | null = null;
      for (let i = 0; i < r.pts.length; i++) {
        const p = r.pts[i]!, a = r.pts[Math.max(0, i - 1)]!, b = r.pts[Math.min(r.pts.length - 1, i + 1)]!;
        const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
        const nx = (-dz / l) * side, nz = (dx / l) * side;
        const d = waterline(heightAt, p.x, p.z, nx, nz, p.surface, hw);
        if (d === null) { if (prev) gaps++; prev = null; continue; }
        const base = pos.length / 3;
        for (const o of WB.rows) {
          const x = p.x + nx * (d + o), z = p.z + nz * (d + o), y = heightAt(x, z);
          pos.push(x, Math.max(y, p.surface - 0.05) + WB.lift, z);
          hs.push(y - p.surface);
          ss.push(p.s);
        }
        if (prev && Math.abs(prev.d - d) <= WB.gapM) {
          for (let k = 0; k < rows - 1; k++) {
            const a0 = prev.base + k, b0 = base + k;
            if (side > 0) idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
            else idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
          }
        } else if (prev) gaps++;
        prev = { base, d };
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aH', new THREE.Float32BufferAttribute(hs, 1));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return { geometry: g, gaps };
}

export function createWetBanks(): WetBanks {
  const off = typeof location !== 'undefined' && wetbanksOff(location.search);
  const stats: Stats = { off, on: false, built: false, rivers: 0, verts: 0, gaps: 0, draws: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfWetbanks: unknown }).__tfWetbanks = { stats };
  if (off) return { stats, update() {} };
  const sh = lakeOverlay().shared; // the sky's sun and horizon colours (the lake's own, by reference, once found)
  const U: Record<string, THREE.IUniform> = {
    uTime: fx.time, uRain: fx.rain, uDay: fx.day, uR: { value: WB.lapLo },
    sunDir: sh.sunDir!, sunColor: sh.sunColor!, bottomColor: sh.bottomColor!,
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -4;
  let mesh: THREE.Mesh | null = null;
  let key = '';
  return {
    stats,
    update(st, scene) {
      const k = `${st.seed}|${st.mapId}|${st.worldV}`;
      if (k !== key || (mesh && !mesh.parent)) {
        key = k;
        mesh?.removeFromParent();
        mesh?.geometry.dispose();
        mesh = null;
        const c = st.worldV === 2 ? createHeightContext(st.seed, st.mapId, 2) : null;
        const rivers = c?.world2?.rivers ?? [];
        stats.rivers = rivers.length;
        if (c && rivers.length) {
          const strips = buildBankStrips(rivers, c.heightAt);
          mesh = new THREE.Mesh(strips.geometry, mat);
          mesh.name = 'wetbanks';
          mesh.renderOrder = 2.5; // after the ground, before the rivers (renderOrder 3): the water lies over its wet edge
          mesh.raycast = () => {};
          scene.add(mesh);
          stats.built = true;
          stats.verts = strips.geometry.getAttribute('position').count;
          stats.gaps = strips.gaps;
        }
      }
      if (!mesh) { stats.on = false; stats.draws = 0; return; }
      U.sunDir = sh.sunDir!; U.sunColor = sh.sunColor!; U.bottomColor = sh.bottomColor!;
      U.uR!.value = lapUp(windU.str.value);
      const on = !(st.quality === 'low' || st.batterySaver);
      mesh.visible = on;
      stats.on = on;
      stats.draws = on ? 1 : 0;
    },
  };
}
