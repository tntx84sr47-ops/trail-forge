/** Static ART kit: all opaque parts merged into one vertex-colour geometry per object.
 * Coordinates in metres. No world state, textures, collision or per-frame allocations.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export type V3=[number,number,number];
export type RegionArt='meadow'|'forest'|'lake'|'ridge'|'lighthouse';
export const REGIONAL_ART={
 meadow:{wood:0x927049,edge:0x553d29,stone:0xaaa394,roof:0x997749,cloth:0x8d5940,iron:0x625f54},
 forest:{wood:0x725039,edge:0x443329,stone:0x79786a,roof:0x4e5544,cloth:0x727b4f,iron:0x555953},
 lake:{wood:0x938775,edge:0x5e5142,stone:0x929c95,roof:0x536b69,cloth:0xa87d4d,iron:0x59615f},
 ridge:{wood:0x887459,edge:0x514b40,stone:0x888681,roof:0x52565a,cloth:0x8b6351,iron:0x66666a},
 lighthouse:{wood:0xb0a18a,edge:0x6c5e4b,stone:0xb0a995,roof:0x7f5546,cloth:0x537e83,iron:0x6a7776},
} as const;
export function variation(color:number,seed:number,amount=.12){
 const r=Math.sin(seed*78.233+19.19)*43758.5453;
 return new THREE.Color(color).multiplyScalar(1+(r-Math.floor(r)-.5)*2*amount);
}
export class RegionalMeshBuilder {
 private parts:THREE.BufferGeometry[]=[];
 add(src:THREE.BufferGeometry,color:number|THREE.Color,p:V3=[0,0,0],r:V3=[0,0,0],s:V3=[1,1,1]){
  const geo=src.index?src.toNonIndexed():src.clone();src.dispose();
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),new THREE.Vector3(...s)));
  for(const k of Object.keys(geo.attributes))if(k!=='position'&&k!=='normal')geo.deleteAttribute(k);
  const c=new THREE.Color(color),n=geo.getAttribute('position').count,cols=new Float32Array(n*3);
  for(let i=0;i<n;i++)cols.set([c.r,c.g,c.b],i*3);
  geo.setAttribute('color',new THREE.BufferAttribute(cols,3));this.parts.push(geo);
 }
 box(p:V3,size:V3,color:number|THREE.Color,r:V3=[0,0,0]){this.add(new THREE.BoxGeometry(...size),color,p,r);}
 cylinder(p:V3,r1:number,r2:number,h:number,color:number|THREE.Color,r:V3=[0,0,0],segments=7){this.add(new THREE.CylinderGeometry(r1,r2,h,segments,1),color,p,r);}
 beam(a:V3,b:V3,width:number,color:number|THREE.Color,depth=width){
  const start=new THREE.Vector3(...a),delta=new THREE.Vector3(...b).sub(start),len=delta.length();
  if(len<1e-5)return;
  const mid=start.addScaledVector(delta,.5);
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  const r=new THREE.Euler().setFromQuaternion(q);
  this.box([mid.x,mid.y,mid.z],[width,len,depth],color,[r.x,r.y,r.z]);
 }
 ring(p:V3,radius:number,tube:number,color:number,r:V3=[0,0,0]){this.add(new THREE.TorusGeometry(radius,tube,4,10),color,p,r);}
 finish(){
  const g=this.parts.length?mergeGeometries(this.parts,false):null;
  this.parts.forEach(x=>x.dispose());this.parts=[];
  if(g){g.computeBoundingBox();g.computeBoundingSphere();return g;}
  const empty=new THREE.BufferGeometry();empty.setAttribute('position',new THREE.Float32BufferAttribute([],3));return empty;
 }
}
export function artTriangles(g:THREE.BufferGeometry){return (g.index?.count??g.getAttribute('position')?.count??0)/3;}
export function artMesh(g:THREE.BufferGeometry){
 const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:.02}));
 m.castShadow=true;m.receiveShadow=true;return m;
}
export function freeArt(m:THREE.Mesh){m.removeFromParent();m.geometry.dispose();for(const mat of Array.isArray(m.material)?m.material:[m.material])mat.dispose();}
