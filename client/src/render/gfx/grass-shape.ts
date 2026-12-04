import * as THREE from 'three';

import {bladePosition} from './grass-blade';
export {bladePosition};
type Original={positions:Float32Array; color:THREE.Color; enabled:boolean};
const originals=new WeakMap<THREE.InstancedMesh,Original>();
/** Mutate only the private per-world grass geometry. A/B restores the exact original vertices and tint. */
export function setGrassArt(mesh:THREE.InstancedMesh,enabled:boolean):void{
 const mat=mesh.material,geo=mesh.geometry;
 if(Array.isArray(mat)||!(mat instanceof THREE.MeshStandardMaterial))return;
 let original=originals.get(mesh);
 if(!original){if(!enabled)return;original={positions:Float32Array.from(geo.attributes.position.array),color:mat.color.clone(),enabled:false};originals.set(mesh,original);}
 if(original.enabled===enabled)return;
 original.enabled=enabled;
 const p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  const j=i*3,x=original.positions[j]!,y=original.positions[j+1]!,z=original.positions[j+2]!;
  if(enabled)p.setXYZ(i,...bladePosition(x,y,z));else p.setXYZ(i,x,y,z);
 }
 p.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();mesh.computeBoundingSphere();
 mat.color.copy(original.color);if(enabled)mat.color.multiply(new THREE.Color(.83,.86,.68));
}
