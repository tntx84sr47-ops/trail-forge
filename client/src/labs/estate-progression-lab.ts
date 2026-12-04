import * as THREE from 'three';
import { estateMesh, type EstateKind, type EstateRegion } from '../render/gfx/estate-progression-data.mjs';

const kinds: EstateKind[] = ['tent','cottage','homestead','manor','estate','market'];
/** Review gallery, not a placement or upgrade command. Caller supplies camera and lights. */
export function createEstateProgressionLab(region: EstateRegion='lake', variant:0|1|2=0) {
  const group = new THREE.Group();
  group.name='estate-progression-lab';
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94,flatShading:true});
  const geometries:THREE.BufferGeometry[]=[];
  const stats=kinds.map((kind,i)=>{
    const data=estateMesh(kind,region,variant);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(data.position,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(data.color,3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,material);
    mesh.name=kind;
    const x=(i%3-1)*20,z=(Math.floor(i/3)-.5)*20;
    mesh.position.set(x,0,z);group.add(mesh);geometries.push(geo);
    return {kind,x,z,triangles:data.triangles,bounds:data.bounds};
  });
  let disposed=false;
  return {group,stats,dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();for(const geo of geometries)geo.dispose();material.dispose();}};
}
