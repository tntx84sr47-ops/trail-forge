import type * as THREE from 'three';
import { patchVegetationFade } from './cover-fade-model.mjs';

/** The fade finishes 20m before the existing horizontal sector cull. */
export const COVER_FADE = { undergrowth: [125,150], reeds: [145,170] } as const;
type CoverKind = keyof typeof COVER_FADE;
const applied = new WeakSet<THREE.Material>();

/** Call at construction, before first render, ONLY on the locally owned
 * direct instanced meshes of createReeds/createUndergrowth, before async GLB rocks.
 * Existing wind, aim tunnel, height fog and material ownership remain intact.
 * No changes to visibility/collision/placement or to the culler. */
export function installCoverFade(group:THREE.Group,kind:CoverKind):number {
  const [start,end]=COVER_FADE[kind];
  let count=0;
  for(const obj of group.children){
    const mesh=obj as THREE.InstancedMesh;
    if(!mesh.isInstancedMesh||Array.isArray(mesh.material))continue;
    const mat=mesh.material;
    if(applied.has(mat)||mat.transparent||mat.alphaTest>0||mat.opacity!==1)continue;
    // Capture the original key BEFORE wrapping onBeforeCompile (Three's default
    // key is the callback source). Wind's key includes its own material options.
    const previous=mat.onBeforeCompile;
    const key=mat.customProgramCacheKey();
    mat.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      const patched=patchVegetationFade(shader.vertexShader,shader.fragmentShader,start,end);
      if(!patched)return; // Unknown shader shape: retain prior material, no crash.
      shader.vertexShader=patched.vertexShader;
      shader.fragmentShader=patched.fragmentShader;
    };
    mat.customProgramCacheKey=()=>key+'|tf-cover-v1-'+kind+'-'+start+'-'+end;
    mat.needsUpdate=true;
    applied.add(mat);count++;
  }
  return count;
}
