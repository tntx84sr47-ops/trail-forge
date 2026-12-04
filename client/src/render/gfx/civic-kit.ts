import * as THREE from 'three';
import { buildCivic, type CivicData, type CivicType, type CivicStage, type CivicRegion } from './civic-kit-data.mjs';

export interface CivicVisual { mesh: THREE.Mesh; data: CivicData; dispose(): void }
/** Local visual origin only. No collision, terrain edits, placement permission or production logic. */
export function createCivicVisual(type: CivicType, tier: 1|2|3, stage: CivicStage, region: CivicRegion): CivicVisual {
  const data = buildCivic(type, tier, stage, region);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0,flatShading:true});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'civic-' + type + '-' + tier + '-' + stage;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  let disposed = false;
  return {mesh,data,dispose(){if(disposed)return;disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
