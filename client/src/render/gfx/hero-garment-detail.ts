import * as THREE from 'three';
import {constructionVertex} from './hero-garment-construction.mjs';
type Part='torso'|'arm'|'leg'|'pelvis';
/** Bake a rest-space garment study on the same vertex/skin/UV topology.
 * Preserve relative morph buffers and revert precisely. No additional draw.
 * Color mask supplies low-frequency seams when geometric resolution is limited. */
export function makeGarmentConstruction(mesh:THREE.Mesh,part:Part){
 const g=mesh.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color');
 const baseP=Float32Array.from(p.array),baseN=Float32Array.from(n.array),baseC=Float32Array.from(c.array);
 const nextP=baseP.slice(),nextC=baseC.slice();
 for(let i=0;i<p.count;i++){
  const k=i*3,v=constructionVertex(part,baseP[k]!,baseP[k+1]!,baseP[k+2]!);
  nextP.set(v.position,k);for(let j=0;j<3;j++)nextC[k+j]=baseC[k+j]!*v.shade;
 }
 // Derive differential normals from two copies of the same split topology.
 // Thus toggling does not reintroduce an angular seam from the old UV split.
 const a=g.clone(),b=g.clone();b.setAttribute('position',new THREE.BufferAttribute(nextP,3));
 a.computeVertexNormals();b.computeVertexNormals();
 const na=a.getAttribute('normal'),nb=b.getAttribute('normal'),nextN=baseN.slice(),v=new THREE.Vector3();
 for(let i=0;i<n.count;i++){v.set(baseN[i*3]!+nb.getX(i)-na.getX(i),baseN[i*3+1]!+nb.getY(i)-na.getY(i),baseN[i*3+2]!+nb.getZ(i)-na.getZ(i)).normalize();nextN.set(v.toArray(),i*3);}
 a.dispose();b.dispose();
 let on=false;
 return {set(active:boolean){if(active===on)return;on=active;
  (p.array as Float32Array).set(on?nextP:baseP);(n.array as Float32Array).set(on?nextN:baseN);(c.array as Float32Array).set(on?nextC:baseC);
  p.needsUpdate=n.needsUpdate=c.needsUpdate=true;g.computeBoundingSphere();
 }};
}
