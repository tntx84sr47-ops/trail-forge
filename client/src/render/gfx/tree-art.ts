/** Branch and root geometry, crown groups and folded palm fronds.
 * Two vertex-coloured batches: static bark and wind-animated foliage.
 * No modification of live GLB templates, colliders or tree placement.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {applyWind} from '../wind';
import {treeBlueprint,type Species,type TreeAge,type TreeDetail,type V3} from './tree-art-data.mjs';
class Builder{
 private parts:THREE.BufferGeometry[]=[];
 add(g:THREE.BufferGeometry,p:V3,s:V3,color:number,q=new THREE.Quaternion(),grain=false){
  const f=g.index?g.toNonIndexed():g.clone();g.dispose();
  const pos=f.getAttribute('position'),a=new Float32Array(pos.count*3),c=new THREE.Color(color);
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const k=grain?.83+.17*Math.sin(Math.atan2(z,x)*7+y*.83)**2:.83+.23*Math.max(0,Math.min(1,y*.5+.5));
   a.set([c.r*k,c.g*k,c.b*k],i*3);
  }
  f.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p),q,new THREE.Vector3(...s)));
  for(const k of Object.keys(f.attributes))if(k!=='position'&&k!=='normal')f.deleteAttribute(k);
  f.setAttribute('color',new THREE.BufferAttribute(a,3));this.parts.push(f);
 }
 finish(){const g=mergeGeometries(this.parts,false);this.parts.forEach(p=>p.dispose());this.parts=[];if(!g)throw Error('empty tree geometry');g.computeBoundingBox();g.computeBoundingSphere();return g;}
}
function frond(a:V3,b:V3,c:V3,width:number){
 const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),C=new THREE.Vector3(...c),d=C.clone().sub(A);
 const side=new THREE.Vector3(-d.z,0,d.x).normalize();
 const positions:number[]=[];
 const tri=(x:THREE.Vector3,y:THREE.Vector3,z:THREE.Vector3)=>positions.push(...x.toArray(),...y.toArray(),...z.toArray());
 for(let i=0;i<5;i++){
  const t=i/5,u=(i+1)/5,point=(k:number)=>A.clone().multiplyScalar((1-k)**2).addScaledVector(B,2*k*(1-k)).addScaledVector(C,k*k);
  const p=point(t),q=point(u),mid=point((t+u)/2),w=width*Math.sin(Math.PI*(t+u)/2);
  for(const sign of [-1,1]){const tip=mid.clone().addScaledVector(side,w*sign);tip.y-=w*.26;tri(p,tip,q);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();return g;
}
export function buildTreeArt(species:Species,age:TreeAge='mature',seed=42,detail:TreeDetail='near'){
 const recipe=treeBlueprint(species,age,seed,detail),b=new Builder(),f=new Builder(),near=detail==='near';
 for(const branch of recipe.bark){
  const a=new THREE.Vector3(...branch.a),d=new THREE.Vector3(...branch.b).sub(a),len=d.length(),p=a.addScaledVector(d,.5);
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  b.add(new THREE.CylinderGeometry(branch.r1,branch.r0,len+.018,near?7:5,1,true),[p.x,p.y,p.z],[1,1,1],recipe.palette.bark,q,true);
 }
 for(const c of recipe.crowns){
  f.add(new THREE.IcosahedronGeometry(1,near?1:0),c.at,c.size,recipe.palette.leaf[c.color]!);
 }
 for(const l of recipe.leaves)f.add(frond(l.a,l.b,l.c,l.width),[0,0,0],[1,1,1],recipe.palette.leaf[l.color]!);
 const bark=b.finish(),foliage=f.finish();
 return {bark,foliage,triangles:(bark.getAttribute('position').count+foliage.getAttribute('position').count)/3,height:recipe.height};
}
export function treeArtMaterials(height:number){
 const bark=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,side:THREE.DoubleSide});
 const leaf=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.90,side:THREE.DoubleSide});
 applyWind(leaf,{height:Math.max(1,height),amp:.23});
 return {bark,leaf};
}
