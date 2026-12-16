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
 */
import * as THREE from 'three';
import { DESIRE } from '@shared/world/desire-lines.ts';
import { PATH_FIELD, sampleField } from './v1-paths-bake';
import { currentPathField } from './v1-paths-field';
import { desireTexture, desireGrid } from './desire-lines';
import { TRAIL_GLSL, trailDistance, trailGroundOn, trailUniforms } from './v1-trail-field'; // W137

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
const stats = { materials: 0, cpuAsks: 0, cpuHidden: 0 };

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

const done = new WeakSet<THREE.Material>();

/** Shrink each plant instance on trodden ground (install after applyWind / applyCoverFade). */
export function applyTrodden(mat: THREE.Material): void {
  if (off() || done.has(mat)) return;
  done.add(mat);
  stats.materials++;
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
    if (pf) {
      shader.uniforms.uTdPathTex = { value: pf.tex };
      shader.uniforms.uTdPathRect = { value: pf.rect };
    }
    const pars = `
      uniform sampler2D uTdWearTex;
      uniform vec4 uTdWearRect;
      ${pf ? '#define TF_TD_PATH 1\n      uniform sampler2D uTdPathTex;\n      uniform vec4 uTdPathRect;' : ''}
      ${tr ? `#define TF_TD_TRAIL 1\n${TRAIL_GLSL}` : ''}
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
      }`;
    const shrink = `
      {
        #ifdef USE_INSTANCING
        vec2 tdOrg = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        #else
        vec2 tdOrg = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        #endif
        float tdK = tfTrodden(tdOrg);
        transformed *= 1.0 - tdK; // a trodden plant shrinks to nothing at its root
      }`;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${pars}`);
    if (shader.vertexShader.includes('#include <project_vertex>')) shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `${shrink}\n#include <project_vertex>`);
    else shader.vertexShader = shader.vertexShader.replace('vec4 mvPosition = vec4( transformed, 1.0 );', `${shrink}\nvec4 mvPosition = vec4( transformed, 1.0 );`); // applyWind's own project step
  };
  mat.customProgramCacheKey = () => `${key}:tf-trodden${trailGroundOn() ? ':trail' : ''}`;
  mat.needsUpdate = true;
}

if (typeof window !== 'undefined') (window as unknown as { __tfTrodden?: unknown }).__tfTrodden = { stats, at: troddenAt };
