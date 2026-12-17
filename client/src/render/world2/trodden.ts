/**
 * WORLD W111 TRODDEN-GROUND — plants do not grow where people walk. On the family's v1 world grass blades, bushes, ferns,
 * flowers and the habitat tufts thin out and vanish on the W106 footpaths (path field) and on the family's W110 desire
 * lines (wear texture), live as the lines grow. Two ways in:
 *  - `applyTrodden(mat)`: a vertex hook for instanced plant materials, chained after applyWind / cover fade. It shrinks each
 *    instance toward its root by how trodden the ground under it is (no draw call, no CPU per frame).
 *  - `troddenAt(x, z)`: the same answer on the CPU (0 untouched … 1 path middle / bare earth), for layers that place plants
 *    once (gfx-live habitat `blocked`).
 * v1 only (v2 roads have their own verges); ?trodden=0 off. QA: window.__tfTrodden.
 * W137: the W134 wood trails too, from their sparse tile field (v1-trail-field.ts), filled in once the woods are built.
 * W146: `applyTrodden(mat, { verge: true })` (the grass blades): just past the trodden strip of a footpath or a wood trail
 * the blades grow taller and go to seed (v1-verge.ts); `vergeAt(x, z)` is the same on the CPU (QA).
 * W148: `applyTrodden(mat, { trample: true })` (the grass blades): blades lie flattened along fresh tracks of the family,
 * horses and large animals (the moving trample texture of v1-trample.ts).
 */
import * as THREE from 'three';
import { DESIRE } from '@shared/world/desire-lines.ts';
import { PATH_FIELD, sampleField } from './v1-paths-bake';
import { currentPathField } from './v1-paths-field';
import { desireTexture, desireGrid } from './desire-lines';
import { TRAIL_GLSL, trailDistance, trailGroundOn, trailUniforms } from './v1-trail-field'; // W137
import { V1_VERGE, VERGE_GLSL, vergeK, vergeOn } from './v1-verge'; // W146
import { TRAMPLE_BEND_GLSL, TRAMPLE_GLSL, trampleField, trampleOn } from './v1-trample'; // W148

export const TRODDEN = {
  /** Path field (shader distance, ≈ half-width + 0.35 on the path middle): plants gone below `in`, full height past `out`. */
  in: 0.95,
  out: 1.55,
  /** Wear: plants start to thin at worn-grass level and are gone a little before bare earth. */
  wearIn: DESIRE.showFrom,
  wearOut: DESIRE.full * 0.75,
  /** W137: wood trails (0.9 m wide), metres from the trail middle: plants gone below `trailIn`, full height past `trailOut`. */
  trailIn: 0.55,
  trailOut: 1.15,
} as const;

const off = (): boolean => typeof location !== 'undefined' && /[?&]trodden=0/.test(location.search);
const stats = { materials: 0, cpuAsks: 0, cpuHidden: 0, verge: 0, trample: 0 };

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How trodden the ground at (x, z) is: 0 untouched … 1 path middle / bare desire line. */
export function troddenAt(x: number, z: number): number {
  if (off()) return 0;
  stats.cpuAsks++;
  let k = 0;
  const f = currentPathField;
  if (f) k = 1 - smooth(TRODDEN.in, TRODDEN.out, sampleField(f.field, x, z));
  const g = desireGrid();
  if (g) {
    const c = g.level(x, z); // 0..1 between showFrom and full
    const w = c > 0 ? DESIRE.showFrom + c * (DESIRE.full - DESIRE.showFrom) : 0;
    k = Math.max(k, smooth(TRODDEN.wearIn, TRODDEN.wearOut, w));
  }
  if (trailGroundOn()) k = Math.max(k, 1 - smooth(TRODDEN.trailIn, TRODDEN.trailOut, trailDistance(x, z))); // W137
  if (k > 0.5) stats.cpuHidden++;
  return k;
}

/** W146: how much path verge there is at (x, z), past a footpath's or a wood trail's trodden strip (0..1). */
export function vergeAt(x: number, z: number): number {
  if (off() || !vergeOn()) return 0;
  let v = 0;
  const f = currentPathField;
  if (f) v = vergeK(sampleField(f.field, x, z), TRODDEN.out);
  if (trailGroundOn()) v = Math.max(v, vergeK(trailDistance(x, z), TRODDEN.trailOut));
  return v * (1 - troddenAt(x, z)); // never on another path's trodden ground
}

const done = new WeakSet<THREE.Material>();

/** Shrink each plant instance on trodden ground (install after applyWind / applyCoverFade). */
export function applyTrodden(mat: THREE.Material, o: { verge?: boolean; trample?: boolean } = {}): void {
  if (off() || done.has(mat)) return;
  done.add(mat);
  stats.materials++;
  const verge = !!o.verge && vergeOn(); // W146
  if (verge) stats.verge++;
  const trample = !!o.trample && trampleOn(); // W148
  if (trample) stats.trample++;
  const prev = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer);
    const pf = currentPathField;
    const wear = desireTexture();
    shader.uniforms.uTdWearTex = { value: wear.tex };
    shader.uniforms.uTdWearRect = { value: wear.rect };
    const tr = trailGroundOn(); // W137: the shared trail-field uniforms (filled in when the woods are built)
    if (tr) Object.assign(shader.uniforms, trailUniforms);
    if (trample) {
      const f = trampleField();
      shader.uniforms.uTpTex = { value: f.tex };
      shader.uniforms.uTpRect = { value: f.rect };
    }
    if (pf) {
      shader.uniforms.uTdPathTex = { value: pf.tex };
      shader.uniforms.uTdPathRect = { value: pf.rect };
    }
    const pars = `
      uniform sampler2D uTdWearTex;
      uniform vec4 uTdWearRect;
      ${pf ? '#define TF_TD_PATH 1\n      uniform sampler2D uTdPathTex;\n      uniform vec4 uTdPathRect;' : ''}
      ${tr ? `#define TF_TD_TRAIL 1\n${TRAIL_GLSL}` : ''}
      ${verge ? `#define TF_TD_VERGE 1\n${VERGE_GLSL}\n      varying float vTdV;\n      varying float vTdTip;` : ''}
      ${trample ? `#define TF_TD_TRAMPLE 1\n${TRAMPLE_GLSL}` : ''}
      float tfTrodden(vec2 p) {
        float w = texture2D(uTdWearTex, (p - uTdWearRect.xy) * uTdWearRect.zw).r * ${DESIRE.cap.toFixed(1)};
        float k = smoothstep(${TRODDEN.wearIn.toFixed(2)}, ${TRODDEN.wearOut.toFixed(2)}, w);
        #ifdef TF_TD_PATH
        float d = texture2D(uTdPathTex, (p - uTdPathRect.xy) * uTdPathRect.zw).r * ${(PATH_FIELD.lo + PATH_FIELD.hi).toFixed(3)} - ${PATH_FIELD.lo.toFixed(3)};
        k = max(k, 1.0 - smoothstep(${TRODDEN.in.toFixed(2)}, ${TRODDEN.out.toFixed(2)}, d));
        #endif
        #ifdef TF_TD_TRAIL
        k = max(k, 1.0 - smoothstep(${TRODDEN.trailIn.toFixed(2)}, ${TRODDEN.trailOut.toFixed(2)}, tfTrailD(p)));
        #endif
        return k;
      }
      #ifdef TF_TD_VERGE
      float tfVerge(vec2 p) {
        float v = 0.0;
        #ifdef TF_TD_PATH
        float d = texture2D(uTdPathTex, (p - uTdPathRect.xy) * uTdPathRect.zw).r * ${(PATH_FIELD.lo + PATH_FIELD.hi).toFixed(3)} - ${PATH_FIELD.lo.toFixed(3)};
        v = tfVergeK(d, ${TRODDEN.out.toFixed(2)});
        #endif
        #ifdef TF_TD_TRAIL
        v = max(v, tfVergeK(tfTrailD(p), ${TRODDEN.trailOut.toFixed(2)}));
        #endif
        return v;
      }
      #endif`;
    const shrink = `
      {
        #ifdef USE_INSTANCING
        vec2 tdOrg = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        #else
        vec2 tdOrg = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        #endif
        float tdK = tfTrodden(tdOrg);
        transformed *= 1.0 - tdK; // a trodden plant shrinks to nothing at its root
        #ifdef TF_TD_VERGE
        vTdTip = clamp(position.y / ${o.verge ? '0.55' : '1.0'}, 0.0, 1.0); // W146: the blade's own height (0 root … 1 tip)
        vTdV = tfVerge(tdOrg) * (1.0 - tdK);
        transformed.y *= 1.0 + ${V1_VERGE.taller.toFixed(2)} * vTdV; // the verge: taller, unmown grass
        #endif
        #ifdef TF_TD_TRAMPLE
        ${TRAMPLE_BEND_GLSL}
        #endif
      }`;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${pars}`);
    if (shader.vertexShader.includes('#include <project_vertex>')) shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `${shrink}\n#include <project_vertex>`);
    else shader.vertexShader = shader.vertexShader.replace('vec4 mvPosition = vec4( transformed, 1.0 );', `${shrink}\nvec4 mvPosition = vec4( transformed, 1.0 );`); // applyWind's own project step
    if (verge) { // W146: the verge's blades go to seed: straw-gold towards the tips
      const c = V1_VERGE.seed;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vTdV;\nvarying float vTdTip;')
        .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= mix(vec3(1.0), vec3(${c[0].toFixed(2)}, ${c[1].toFixed(2)}, ${c[2].toFixed(2)}), vTdV * smoothstep(${V1_VERGE.tipFrom.toFixed(2)}, 1.0, vTdTip));`);
    }
  };
  mat.customProgramCacheKey = () => `${key}:tf-trodden${trailGroundOn() ? ':trail' : ''}${verge ? ':verge' : ''}${trample ? ':trample' : ''}`;
  mat.needsUpdate = true;
}

if (typeof window !== 'undefined') (window as unknown as { __tfTrodden?: unknown }).__tfTrodden = { stats, at: troddenAt, vergeAt };
