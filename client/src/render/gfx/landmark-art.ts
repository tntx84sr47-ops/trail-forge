/** Scenic landmarks — local-space visual candidates, no new world location or collision. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export type LandmarkArt='stone-arch'|'mossy-boulder'|'fallen-giant'|'spring-cairn';
const STONE=[0x898b7c,0x70796f,0x9b9986],MOSS=0x536b3c;
type V=[number,number,number];
class RockKit{
 private parts:THREE.BufferGeometry[]=[];
 add(g:THREE.BufferGeometry,p:V,s:V,col:number,r:V=[0,0,0]){
  const f=g.index?g.toNonIndexed():g.clone();g.dispose();
  f.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),new THREE.Vector3(...s)));
  const pos=f.getAttribute('position'),a=new Float32Array(pos.count*3),c=new THREE.Color(col);
  for(let i=0;i<pos.count;i++){
   const k=.88+.12*Math.sin(pos.getX(i)*4.3+pos.getZ(i)*2.2)**2;
   a.set([c.r*k,c.g*k,c.b*k],i*3);
  }
  for(const k of Object.keys(f.attributes))if(k!=='position'&&k!=='normal')f.deleteAttribute(k);
  f.setAttribute('color',new THREE.BufferAttribute(a,3));this.parts.push(f);
 }
 rock(p:V,s:V,idx:number,near:boolean){this.add(new THREE.IcosahedronGeometry(1,near?1:0),p,s,STONE[idx%3]!,[idx*.13,idx*.71,idx*.2]);}
 moss(p:V,s:V){this.add(new THREE.IcosahedronGeometry(1,0),p,s,MOSS);}
 finish(){const g=mergeGeometries(this.parts,false);this.parts.forEach(p=>p.dispose());if(!g)throw Error('empty landmark');g.computeBoundingSphere();return g;}
}
export function landmarkGeometry(kind:LandmarkArt,near=true){
 const b=new RockKit();
 if(kind==='stone-arch'){
  // Large opening; art only, do not infer walkable clearance from preview.
  for(const sign of [-1,1])for(let i=0;i<4;i++){
   b.rock([sign*(1.95-.11*i),.45+i*.78,0],[.64,.52,.81],i,near);
   if(near)b.moss([sign*(2.19-.11*i),.83+i*.78,.16],[.38,.14,.55]);
  }
  for(let i=0;i<7;i++){const t=i*Math.PI/6;b.rock([1.55*Math.cos(t),2.8+1.1*Math.sin(t),0],[.58,.49,.79],i,near);}
  if(near)for(const x of [-2.3,2.3])b.rock([x,.16,.88],[.67,.33,.56],2,true);
 }else if(kind==='mossy-boulder'){
  b.rock([0,.97,0],[2.1,1.4,1.45],1,near);
  for(let i=0;i<7;i++){const t=i*2.399963;b.moss([Math.cos(t)*1.25,1.65+Math.sin(t)*.18,Math.sin(t)*.78],[.68,.16,.52]);}
  for(let i=0;i<4;i++){const t=i*1.7;b.rock([Math.cos(t)*2.0,.30,Math.sin(t)*1.45],[.62,.38,.58],i,near);}
 }else if(kind==='fallen-giant'){
  const r=[0,0,Math.PI/2-.08] as V;
  b.add(new THREE.CylinderGeometry(.48,.76,6.2,near?12:7),[0,.73,0],[1,1,1],0x70513a,r);
  b.add(new THREE.CylinderGeometry(.62,.62,.018,near?12:7),[-3.05,.98,0],[1,1,1],0xb59668,r);
  if(near)for(let i=1;i<4;i++)b.add(new THREE.TorusGeometry(i*.14,.014,4,16),[-3.065,.98,0],[1,1,1],0x866748,[0,Math.PI/2,0]);
  for(let i=0;i<5;i++){b.moss([-2+i*.9,1.18,Math.sin(i)*.21],[.67,.13,.39]);}
  for(const s of [-1,1])b.add(new THREE.CylinderGeometry(.035,.17,1.6,6),[s*1.3,.61,s*.63],[1,1,1],0x70513a,[Math.PI*.28,0,s*.45]);
 }else{
  for(let i=0;i<12;i++){const t=i*Math.PI/6;b.rock([Math.cos(t)*1.36,.19,Math.sin(t)*1.36],[.47,.28,.42],i,near);}
  for(let i=0;i<5;i++)b.rock([-1.55,.29+i*.30,-.36],[.56-i*.075,.22,.43-i*.055],i,near);
  if(near)b.moss([-1.55,1.55,-.36],[.30,.075,.27]);
 }
 return b.finish();
}
