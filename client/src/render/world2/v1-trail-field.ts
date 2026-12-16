/**
 * WORLD W137 V1-TRAIL-GROUND — the GPU side of the wood-trail field (v1-trail-tiles.ts): an index texture (nearest) and
 * a tile atlas (linear), behind uniforms shared by every plant material (trodden.ts applyTrodden). The plant shaders are
 * compiled long before the woods are built (the trails come with the giants, W131/W134), so the uniforms exist from the
 * start, empty (no tile anywhere), and setTrailField() fills them in place: no recompile. ?trailground=0 off.
 * QA: window.__tfTrailGround { tiles, aw, ah, bytes, ms, at(x, z) }.
 */
import * as THREE from 'three';
import { TRAIL_TILES, bakeTrailTiles, sampleTrailTiles, type P2, type TrailTiles } from './v1-trail-tiles';

export function trailGroundOn(): boolean {
  return !(typeof location !== 'undefined' && /[?&]trailground=0/.test(location.search));
}

function r8(data: Uint8Array, w: number, h: number, linear: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

/** The shared uniforms (the same objects in every material, so a new field reaches them all). */
export const trailUniforms = {
  uTdTrailIdx: { value: r8(new Uint8Array(1), 1, 1, false) },
  uTdTrailAtlas: { value: r8(new Uint8Array([255]), 1, 1, true) },
  /** index grid corner x, z and its size in squares */
  uTdTrailGrid: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** tiles per atlas row, atlas w, h (texels), tile side (texels, with border) */
  uTdTrailAtlasInfo: { value: new THREE.Vector4(1, 1, 1, 1) },
};

let current: TrailTiles | null = null;
const qa = { tiles: 0, aw: 0, ah: 0, bytes: 0, ms: 0, dropped: 0, at: (x: number, z: number) => sampleTrailTiles(current, x, z) };
if (typeof window !== 'undefined') (window as unknown as { __tfTrailGround?: unknown }).__tfTrailGround = qa;

/** CPU: metres to the nearest wood trail's middle (TRAIL_TILES.maxD when none near). */
export function trailDistance(x: number, z: number): number {
  return sampleTrailTiles(current, x, z);
}

/** Bake the trails into the field the plant shaders read (an empty list clears it). */
export function setTrailField(trails: readonly (readonly P2[])[]): void {
  const t0 = performance.now();
  const t = trailGroundOn() ? bakeTrailTiles(trails) : null;
  current = t;
  const U = trailUniforms;
  U.uTdTrailIdx.value.dispose();
  U.uTdTrailAtlas.value.dispose();
  if (t) {
    U.uTdTrailIdx.value = r8(t.index, t.gw, t.gh, false);
    U.uTdTrailAtlas.value = r8(t.atlas, t.aw, t.ah, true);
    U.uTdTrailGrid.value.set(t.x0, t.z0, t.gw, t.gh);
    U.uTdTrailAtlasInfo.value.set(t.perRow, t.aw, t.ah, t.side);
  } else {
    U.uTdTrailIdx.value = r8(new Uint8Array(1), 1, 1, false);
    U.uTdTrailAtlas.value = r8(new Uint8Array([255]), 1, 1, true);
    U.uTdTrailGrid.value.set(0, 0, 1, 1);
    U.uTdTrailAtlasInfo.value.set(1, 1, 1, 1);
  }
  qa.tiles = t?.tiles ?? 0;
  qa.aw = t?.aw ?? 0;
  qa.ah = t?.ah ?? 0;
  qa.bytes = t ? t.atlas.length + t.index.length : 0;
  qa.dropped = t?.dropped ?? 0;
  qa.ms = Math.round((performance.now() - t0) * 10) / 10;
}

/** GLSL (vertex): the uniforms and tfTrailD(p), metres to the nearest trail middle, as sampleTrailTiles. */
export const TRAIL_GLSL = `
      uniform sampler2D uTdTrailIdx;
      uniform sampler2D uTdTrailAtlas;
      uniform vec4 uTdTrailGrid;
      uniform vec4 uTdTrailAtlasInfo;
      float tfTrailD(vec2 p) {
        vec2 tc = (p - uTdTrailGrid.xy) / ${TRAIL_TILES.tileM.toFixed(1)};
        vec2 ti = floor(tc);
        if (ti.x < 0.0 || ti.y < 0.0 || ti.x >= uTdTrailGrid.z || ti.y >= uTdTrailGrid.w) return ${TRAIL_TILES.maxD.toFixed(1)};
        float k = floor(texture2D(uTdTrailIdx, (ti + 0.5) / uTdTrailGrid.zw).r * 255.0 + 0.5);
        if (k < 0.5) return ${TRAIL_TILES.maxD.toFixed(1)};
        float n = k - 1.0;
        vec2 cell = vec2(mod(n, uTdTrailAtlasInfo.x), floor(n / uTdTrailAtlasInfo.x));
        vec2 px = cell * uTdTrailAtlasInfo.w + 1.0 + (tc - ti) * (uTdTrailAtlasInfo.w - 2.0);
        return texture2D(uTdTrailAtlas, px / uTdTrailAtlasInfo.yz).r * ${TRAIL_TILES.maxD.toFixed(1)};
      }`;
