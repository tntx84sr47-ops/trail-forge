/** Regional architectural identity — candidate for WORLD's existing house anchors.
 * Uses UV-mapped geometry and shared PBR tiles. Local +Z is entrance. No collision changes.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {makeSurfaceArt,type SurfaceArt,type SurfaceKind,type SurfaceArtQuality} from './surface-art';

export type ArchitectureRegion='meadow'|'forest'|'lake'|'ridge'|'lighthouse';
export type ArchitectureStyle={
 wall:SurfaceKind;roof:SurfaceKind;foundation:SurfaceKind;
 rise:number;wallHeight:number;platform:number;overhang:number;
 roofShape:'gable'|'hip';frame:'exposed'|'logs'|'posts'|'stone'|'stucco';
};
export const ARCHITECTURE:Record<ArchitectureRegion,ArchitectureStyle>={
 meadow:{wall:'plaster',roof:'thatch',foundation:'stone',rise:2.1,wallHeight:2.7,platform:.16,overhang:.48,roofShape:'gable',frame:'exposed'},
 forest:{wall:'timber',roof:'timber',foundation:'stone',rise:1.15,wallHeight:2.8,platform:.23,overhang:.62,roofShape:'gable',frame:'logs'},
 lake:{wall:'timber',roof:'slate',foundation:'timber',rise:1.45,wallHeight:2.5,platform:.85,overhang:.55,roofShape:'gable',frame:'posts'},
 ridge:{wall:'stone',roof:'slate',foundation:'stone',rise:1.02,wallHeight:2.45,platform:.20,overhang:.25,roofShape:'gable',frame:'stone'},
 lighthouse:{wall:'plaster',roof:'slate',foundation:'stone',rise:1.10,wallHeight:2.9,platform:.40,overhang:.64,roofShape:'hip',frame:'stucco'},
};
type Vec=[number,number,number];
const repeatFor:Record<SurfaceKind,number>={timber:.75,stone:1.1,plaster:1.5,iron:.4,cloth:.6,leather:.4,slate:1,thatch:.75};
export interface ArchitectureArt {
 root:THREE.Group;triangles:number;meshes:number;
 setWet(wet:number):void;dispose():void;
}
class Kit {
 private geos=new Map<SurfaceKind,THREE.BufferGeometry[]>();
 add(kind:SurfaceKind,g:THREE.BufferGeometry,position:Vec=[0,0,0],rotation:Vec=[0,0,0],grainAxis:'x'|'y'|'z'='y'){
  const src=g.index?g.toNonIndexed():g.clone();g.dispose();
  const pos=src.getAttribute('position'),normal=src.getAttribute('normal');
  const uv=new Float32Array(pos.count*2),k=repeatFor[kind];
  // UVs derived before transform, so roof panels and rotated beams retain local grain.
  // timber tile grain is along V. Choose the requested longitudinal direction unless
  // viewing its end; end faces get their own perpendicular projection.
  for(let i=0;i<pos.count;i++){
   const p=[pos.getX(i),pos.getY(i),pos.getZ(i)],n=[Math.abs(normal.getX(i)),Math.abs(normal.getY(i)),Math.abs(normal.getZ(i))];
   const perpendicular=n[0]!>=n[1]!&&n[0]!>=n[2]!?0:n[1]!>=n[2]!?1:2;
   const axes=[0,1,2].filter(x=>x!==perpendicular);
   const grain=grainAxis==='x'?0:grainAxis==='y'?1:2;
   const v=axes.includes(grain)?grain:axes[1]!,u=axes.find(x=>x!==v)!;
   uv[i*2]=p[u]!/k;uv[i*2+1]=p[v]!/k;
  }
  src.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  src.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position),new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),new THREE.Vector3(1,1,1)));
  const list=this.geos.get(kind)??[];list.push(src);this.geos.set(kind,list);
 }
 box(kind:SurfaceKind,pos:Vec,size:Vec,rot:Vec=[0,0,0],grain:'x'|'y'|'z'='y'){
  this.add(kind,new THREE.BoxGeometry(...size),pos,rot,grain);
 }
 beam(kind:SurfaceKind,a:Vec,b:Vec,width:number){
  const start=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(start),len=d.length();if(len<1e-6)return;
  const m=start.addScaledVector(d,.5),e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
  this.box(kind,[m.x,m.y,m.z],[width,len,width],[e.x,e.y,e.z]);
 }
 panel(kind:SurfaceKind,vertices:Vec[],faces:number[]){
  const arr:number[]=[];for(const i of faces)arr.push(...vertices[i]!);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));g.computeVertexNormals();
  this.add(kind,g,[0,0,0],[0,0,0],'x');
 }
 finish(q:SurfaceArtQuality,age:number):ArchitectureArt{
  const root=new THREE.Group(),mats:SurfaceArt[]=[],meshes:THREE.Mesh[]=[];
  let triangles=0,disposed=false;
  for(const [kind,geos] of this.geos){
   const merged=mergeGeometries(geos,false);
   for(const g of geos)g.dispose();
   if(!merged)continue;
   const surface=makeSurfaceArt(kind,q,age),m=new THREE.Mesh(merged,surface.material);
   m.name='architecture:'+kind;m.castShadow=true;m.receiveShadow=true;
   mats.push(surface);meshes.push(m);root.add(m);triangles+=merged.getAttribute('position').count/3;
  }
  this.geos.clear();
  return {root,triangles,meshes:meshes.length,setWet(wet){if(disposed)return;for(const m of mats)m.setWet(wet);},
  dispose(){if(disposed)return;disposed=true;root.removeFromParent();meshes.forEach(m=>m.geometry.dispose());mats.forEach(m=>m.dispose());root.clear();}};
 }
}
/** Model has a closed dark entrance panel; do not use as a walkable interior. */
export function buildRegionalHouse(region:ArchitectureRegion,q:SurfaceArtQuality='medium',age=.5):ArchitectureArt{
 const s=ARCHITECTURE[region],b=new Kit(),w=4.6,d=5.2,y=s.platform,h=s.wallHeight,top=y+h;
 const near=q==='high'||q==='ultra';
 if(s.frame==='posts'){
  for(const x of [-w*.43,w*.43])for(const z of [-d*.43,0,d*.43]){
   b.box('timber',[x,y/2-.05,z],[.24,y+.20,.24]);
   if(near)b.beam('timber',[x,.05,z],[x*.74,y-.05,z],.10);
  }
  b.box('timber',[0,y-.12,0],[w+.15,.24,d+.25],[0,0,0],'z');
 }else{
  b.box(s.foundation,[0,y/2,0],[w+.14,y+.04,d+.14]);
 }
 const door=1.12,front=d/2;
 b.box(s.wall,[0,y+h/2,-front],[w,h,.23],[0,0,0],'x');
 for(const x of [-1,1]){
  b.box(s.wall,[x*w/2,y+h/2,0],[.23,h,d],[0,0,0],'z');
  b.box(s.wall,[x*(w+door)/4,y+h/2,front],[(w-door)/2,h,.23],[0,0,0],'x');
 }
 b.box(s.wall,[0,y+2+(h-2)/2,front],[door,h-2,.23],[0,0,0],'x');
 b.box('timber',[0,y+1,front-.07],[door,2,.12]);
 b.box('timber',[0,y+2.04,front+.15],[door+.22,.16,.20],[0,0,0],'x');
 for(const x of [-door/2,door/2])b.box('timber',[x,y+1,front+.15],[.12,2.1,.20]);
 b.box('iron',[.36,y+1,front+.16],[.07,.09,.06]);
 for(const x of [-1.42,1.42]){
  b.box('iron',[x,y+1.55,front+.13],[.62,.63,.055]);
  for(const side of [-1,1]){
   b.box('timber',[x+side*.35,y+1.55,front+.17],[.10,.78,.11]);
   b.box('timber',[x,y+1.55+side*.36,front+.17],[.78,.10,.11],[0,0,0],'x');
  }
  b.box('timber',[x,y+1.55,front+.18],[.055,.63,.08]);
 }
 if(s.frame==='exposed'){
  for(const x of [-1,1])for(const z of [-1,1]){
   b.box('timber',[x*w/2,y+h/2,z*d/2],[.19,h,.19]);
   if(near)b.beam('timber',[x*w*.48,y+h*.50,z*d/2],[x*w*.25,top-.05,z*d/2],.13);
  }
  for(const z of [-front,front])b.box('timber',[0,top-.10,z],[w,.18,.26],[0,0,0],'x');
 }else if(s.frame==='logs'){
  for(let i=0;i<Math.floor(h/.27);i++){
   const yy=y+.13+i*.27;
   for(const x of [-1,1])b.box('timber',[x*(w/2+.08),yy,0],[.18,.19,d+.40],[0,0,0],'z');
   for(const z of [-1,1])for(const x of [-1,1])b.box('timber',[x*(w/2-.12),yy,z*(d/2+.14)],[.54,.20,.38],[0,0,0],'x');
  }
 }else if(s.frame==='stone'){
  for(const x of [-1,1])for(const z of [-1,1])for(let i=0;i<5;i++)
   b.box('stone',[x*w/2,y+.25+i*.45,z*d/2],[.36+(i%2)*.08,.30,.36]);
 }else if(s.frame==='stucco'){
  for(const x of [-1,1])b.box('stone',[x*(w/2+.01),y+h/2,front+.13],[.20,h,.22]);
  b.box('stone',[0,top-.12,front+.13],[w,.18,.24],[0,0,0],'x');
 }
 const rx=w/2+s.overhang,rz=d/2+s.overhang,rise=s.rise;
 if(s.roofShape==='hip'){
  const ridge=rz*.43;
  // Four outward/upward-facing planes. Same continuous roof silhouette from every side.
  b.panel(s.roof,[[-rx,top,-rz],[-rx,top,rz],[0,top+rise,ridge],[0,top+rise,-ridge]],[0,1,2,0,2,3]);
  b.panel(s.roof,[[rx,top,rz],[rx,top,-rz],[0,top+rise,-ridge],[0,top+rise,ridge]],[0,1,2,0,2,3]);
  b.panel(s.roof,[[-rx,top,rz],[rx,top,rz],[0,top+rise,ridge]],[0,1,2]);
  b.panel(s.roof,[[rx,top,-rz],[-rx,top,-rz],[0,top+rise,-ridge]],[0,1,2]);
  b.beam('timber',[0,top+rise+.015,-ridge],[0,top+rise+.015,ridge],.12);
 }else{
  const angle=Math.atan2(rise,rx),length=Math.hypot(rise,rx);
  for(const x of [-1,1]){
   b.box(s.roof,[x*rx/2,top+rise/2,0],[length,.14,rz*2],[0,0,-x*angle],'x');
   if(near)for(let z=-rz+.4;z<rz;z+=.70)b.beam('timber',[0,top+rise+.06,z],[x*rx,top+.04,z],.035);
  }
  for(const z of [-front,front]){
   // End gable triangular closure with outward normals.
   const points:Vec[]=[[-w/2,top,z],[w/2,top,z],[0,top+rise*w/2/rx,z]];
   b.panel(s.wall,points,z>0?[0,1,2]:[0,2,1]);
  }
  b.beam('timber',[0,top+rise+.075,-rz],[0,top+rise+.075,rz],.13);
 }
 if(s.frame==='posts'||s.frame==='stucco'){
  const n=s.frame==='posts'?4:2;
  for(let i=0;i<n;i++)b.box(s.foundation,[0,(i+.5)*y/n,front+(n-i)*.25],[1.65,y/n+.04,.50]);
 }
 return b.finish(q,age);
}
