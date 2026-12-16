/**
 * WORLD W106 V1-FOOTPATHS — the GPU side: the v1 footpaths (v1-paths-model.ts) baked into a one-channel distance texture
 * (v1-paths-bake.ts) for the v1 ground shader (render/terrain.ts: TF_V1P replaces the six straight path segments).
 * ?paths=0 keeps the old straight segments. QA: window.__tfPaths { stats, field, at(x, z) }.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { v1Paths, type V1Path } from './v1-paths-model';
import { PATH_FIELD, bakePathField, sampleField, type PathField } from './v1-paths-bake';
import { brookBeds, v1BrooksOf } from '@shared/world/v1-brook.ts'; // W112: the brook beds are bare wet earth too
import { bakeValley, sampleValley, type ValleyField } from '@shared/world/v1-brook-valley.ts'; // W116: the wet meadow

export interface V1PathFieldGpu {
  tex: THREE.DataTexture; rect: THREE.Vector4; span: number; lo: number; field: PathField; paths: V1Path[];
  /** W115: the brook beds alone (same encoding), so the ground paints them as a wet bed with damp banks, not as footpaths */
  bed: { tex: THREE.DataTexture; rect: THREE.Vector4; field: PathField } | null;
  /** W116: the brook valley's wet meadow (0..1 per byte), tinting the ground; null with ?valley=0 or no brook */
  valley: { tex: THREE.DataTexture; rect: THREE.Vector4; field: ValleyField } | null;
}

/** A field as a linear-filtered one-channel texture + the rect the shader maps world x/z with. */
function fieldTexture(field: PathField | ValleyField): { tex: THREE.DataTexture; rect: THREE.Vector4 } {
  const tex = new THREE.DataTexture(field.data, field.w, field.h, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  const t = field.texelM;
  return { tex, rect: new THREE.Vector4(field.minX - t / 2, field.minZ - t / 2, 1 / (field.w * t), 1 / (field.h * t)) };
}

/** W111: the last field built for the drawn v1 ground (plant layers read it too: render/world2/trodden.ts). */
export let currentPathField: V1PathFieldGpu | null = null;

export function v1PathField(game: Game): V1PathFieldGpu | null {
  currentPathField = null;
  const st = game.state;
  const stats = { paths: 0, metres: 0, texels: 0, ms: 0, list: [] as { id: string; m: number; a: [number, number]; b: [number, number] }[] };
  const qa = { stats, field: null as PathField | null, at: (_x: number, _z: number): number => PATH_FIELD.hi, paths: [] as V1Path[],
    /** W115: metres from the brook bed's edge (≤ 0 in the bed; the shader's noise moves it ±0.4 m) */ bedAt: (_x: number, _z: number): number => PATH_FIELD.hi,
    /** W116: the brook valley's wet meadow 0..1 */ valleyAt: (_x: number, _z: number): number => 0 };
  (globalThis as unknown as { __tfPaths?: unknown }).__tfPaths = qa;
  if (/[?&]paths=0/.test(globalThis.location?.search ?? '') || st.worldV === 2) return null;
  const t0 = performance.now();
  const c = createHeightContext(st.seed, st.mapId, 1);
  const paths = v1Paths(c, st.seed, (st.villages ?? []).map((v) => ({ id: v.id, x: v.center.x, z: v.center.z, r: v.radius })));
  // W112: the brook beds go in the same field (bare earth under the water, no grass or tufts in it); ?brook=0 leaves them out
  const beds = /[?&]brook=0/.test(globalThis.location?.search ?? '') ? [] : brookBeds(v1BrooksOf(st));
  const field = bakePathField([...paths, ...beds]);
  if (!field) return null;
  const { tex, rect } = fieldTexture(field);
  const bedField = beds.length ? bakePathField(beds) : null; // W115
  const bed = bedField ? { ...fieldTexture(bedField), field: bedField } : null;
  const valleyField = beds.length && !/[?&]valley=0/.test(globalThis.location?.search ?? '') ? bakeValley(v1BrooksOf(st), c.heightAt) : null; // W116
  const valley = valleyField ? { ...fieldTexture(valleyField), field: valleyField } : null;
  stats.paths = paths.length;
  stats.metres = Math.round(paths.reduce((s, p) => s + p.length, 0));
  stats.texels = field.w * field.h;
  stats.ms = +(performance.now() - t0).toFixed(1);
  stats.list = paths.map((p) => ({ id: p.id, m: Math.round(p.length), a: [Math.round(p.pts[0]!.x), Math.round(p.pts[0]!.z)], b: [Math.round(p.pts[p.pts.length - 1]!.x), Math.round(p.pts[p.pts.length - 1]!.z)] }));
  qa.field = field;
  qa.paths = paths;
  qa.at = (x, z) => sampleField(field, x, z);
  if (bedField) qa.bedAt = (x, z) => sampleField(bedField, x, z) - PATH_FIELD.shaderHalfM;
  if (valleyField) qa.valleyAt = (x, z) => sampleValley(valleyField, x, z);
  currentPathField = { tex, rect, span: PATH_FIELD.lo + PATH_FIELD.hi, lo: PATH_FIELD.lo, field, paths, bed, valley };
  return currentPathField;
}
