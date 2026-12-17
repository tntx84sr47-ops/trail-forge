/**
 * GFX-STARFINDER (LIVEOPS) — «a kids' star atlas». Rules, numbers and data: starfinder-model.ts, data/constellations.ts.
 * One LineSegments draw (the figures + the dashed pointer to Polaris) on the same turning sky as nightsky.ts, depth-tested
 * just inside the star sphere (hills and trees hide it); names are a few DOM labels over the canvas (crisp text in RU/EN,
 * no font atlas), placed only while the atlas shows. `?starfinder=0` off; `window.__tfStarfinder` = {stats, force(k)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { getLocale } from '../i18n';
import { NIGHT, PLANETS, type V3, apply, skyMatrix } from './nightsky-model';
import { SF, allLabels, atlasK, figureSegments, hiddenByTerrain, labels, pickLabels, pointerSegments, starfinderOff } from './starfinder-model';

const VERT = /* glsl */ `
attribute float aA;
uniform mat3 uSky;
uniform float uR, uK;
varying float vA;
void main(){
  vec3 d = normalize(uSky*position);
  vA = aA*uK*smoothstep(${SF.horizonLo.toFixed(3)}, ${SF.horizonHi.toFixed(3)}, d.y);
  gl_Position = projectionMatrix*viewMatrix*vec4(cameraPosition + d*uR, 1.);
}`;
const FRAG = /* glsl */ `
varying float vA;
void main(){
  if (vA < .004) discard;
  gl_FragColor = vec4(vec3(.72, .82, 1.)*vA, 1.);
}`;

type Stats = { off: boolean; k: number; labels: number; segments: number; draws: number; behindHills: number };

export type Starfinder = { stats: Stats; update(st: GameState, cam: THREE.Camera, canvas: HTMLElement, heightAt?: (x: number, z: number) => number): void };

export function createStarfinder(scene: THREE.Scene): Starfinder {
  const off = typeof location !== 'undefined' && starfinderOff(location.search);
  const stats: Stats = { off, k: 0, labels: 0, segments: 0, draws: 0, behindHills: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfStarfinder: unknown }).__tfStarfinder = { stats, force: (k: number | null) => (forced = k) };
  if (off) return { stats, update() {} };

  const fig = figureSegments(), ptr = pointerSegments();
  const pos = new Float32Array(fig.length + ptr.length);
  pos.set(fig, 0);
  pos.set(ptr, fig.length);
  const nFig = fig.length / 3, nPtr = ptr.length / 3;
  const aA = new Float32Array(nFig + nPtr).fill(SF.lineA, 0, nFig).fill(SF.pointerA, nFig);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aA', new THREE.BufferAttribute(aA, 1));
  const sky = new THREE.Matrix3();
  const U = { uSky: { value: sky }, uR: { value: 1400 }, uK: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const lines = new THREE.LineSegments(g, mat);
  lines.name = 'starfinder-lines';
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = -1;
  lines.raycast = () => {};
  scene.add(lines);
  lines.onBeforeRender = (_r, _s, cam) => {
    U.uR.value = Math.min(1540, ((cam as THREE.PerspectiveCamera).far ?? 1600) * 0.96) * 0.95;
  };
  stats.segments = (nFig + nPtr) / 2;

  const fixed = labels();
  let layer: HTMLDivElement | null = null;
  const els = new Map<string, HTMLSpanElement>();
  const v = new THREE.Vector3(), fwd = new THREE.Vector3();
  let lastLocale = '';
  const hid = new Map<string, { t: number; h: boolean }>(); // GFX-STARFINDER-3: terrain check per label, refreshed every 0.4 s
  const hideAll = () => {
    if (!layer || layer.style.display === 'none') return;
    layer.style.display = 'none';
  };
  let broken = false;
  return {
    stats,
    update(st, cam, canvas, heightAt) {
      if (broken) return;
      try {
        cam.getWorldDirection(fwd);
        const k = forced ?? atlasK(st.timeOfDay ?? 0.5, st.weather, fwd.y);
        stats.k = Math.round(k * 100) / 100;
        lines.visible = k > 0.01;
        stats.draws = lines.visible ? 1 : 0;
        if (!lines.visible) {
          hideAll();
          stats.labels = 0;
          return;
        }
        U.uK.value = k;
        const m = skyMatrix(st.timeOfDay ?? 0.5, NIGHT.lat, (st.simTime ?? 0) / PLANETS.daySec);
        sky.set(m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!);
        // S2 names
        if (!layer) {
          layer = document.createElement('div');
          layer.id = 'tf-starfinder';
          layer.setAttribute('aria-hidden', 'true');
          layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1;font:600 11px/1.1 system-ui,-apple-system,sans-serif;letter-spacing:.02em;';
          canvas.insertAdjacentElement('afterend', layer);
        }
        layer.style.display = '';
        const loc = getLocale();
        if (loc !== lastLocale) {
          lastLocale = loc;
          els.forEach((e) => e.remove());
          els.clear();
        }
        const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1;
        const all = allLabels(fixed, st.timeOfDay ?? 0.5, st.simTime ?? 0, m); // GFX-STARFINDER-2: + the planets
        const now = performance.now();
        const eye: V3 = [cam.position.x, cam.position.y, cam.position.z];
        let behind = 0;
        const byKey = new Map<V3, string>(all.map((l) => [l.d, l.key]));
        const shown = pickLabels(all, (d: V3) => {
          const w = apply(m, d);
          v.set(w[0], w[1], w[2]).multiplyScalar(1000).add(cam.position).project(cam);
          if (v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.94) return null;
          if (heightAt) {
            const key = byKey.get(d)!;
            let c = hid.get(key);
            if (!c || now - c.t > 400) hid.set(key, (c = { t: now, h: hiddenByTerrain(eye, w, heightAt) }));
            if (c.h) { behind++; return null; }
          }
          return { x: (v.x + 1) * 0.5 * W, y: (1 - v.y) * 0.5 * H, wy: w[1] };
        });
        stats.behindHills = behind;
        const keep = new Set<string>();
        for (const s of shown) {
          keep.add(s.key);
          let el = els.get(s.key);
          if (!el) {
            const l = all.find((q) => q.key === s.key)!;
            el = document.createElement('span');
            el.textContent = loc === 'ru' ? l.ru : l.en;
            const fig = l.kind === 'figure';
            el.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;text-shadow:0 0 3px #000,0 0 6px #001;color:${
              fig ? '#a9c4ff' : l.kind === 'north' ? '#ffe9a8' : l.kind === 'planet' ? '#ffd2a0' : '#e8eeff'
            };${fig ? 'font-size:12px;text-transform:uppercase;letter-spacing:.12em;font-weight:500;' : ''}`;
            el.dataset.kind = l.kind;
            layer.appendChild(el);
            el.dataset.w = String(el.offsetWidth); // measured once: no layout reads per frame
            els.set(s.key, el);
          }
          // stars: the name sits to the right of the star; figures: centred on the figure
          const ew = Number(el.dataset.w);
          const dx = el.dataset.kind === 'figure' ? -ew / 2 : s.x + 7 + ew > W - 4 ? -7 - ew : 7; // near the right edge: name on the left
          const dy = el.dataset.kind === 'figure' ? -6 : el.dataset.kind === 'north' ? 6 : -6;
          el.style.transform = `translate(${Math.round(s.x + dx)}px,${Math.round(s.y + dy)}px)`;
          el.style.opacity = String(Math.round(Math.min(1, k * 1.1) * s.a * 100) / 100 * (el.dataset.kind === 'figure' ? 0.8 : 0.95));
          el.style.display = '';
        }
        els.forEach((e, key) => {
          if (!keep.has(key)) e.style.display = 'none';
        });
        stats.labels = shown.length;
      } catch (err) {
        broken = true;
        lines.visible = false;
        hideAll();
        console.warn('[starfinder] disabled', err);
      }
    },
  };
}
