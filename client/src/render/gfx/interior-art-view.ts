/** Batched furnished room, with an open entrance and optional cutaway for art review.
 * Not a collision mesh. The caller owns the real building shell, lights and pathing.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {layout,layoutIssues,ROOMS,type RoomKind,type InteriorQuality} from './interior-art-data.mjs';
import {interiorPropGeometry} from './interior-prop-art';

export type InteriorArtRoom={root:THREE.Group;stats:{props:number;triangles:number;meshes:number};dispose():void};
function shellGeometry(kind:RoomKind,cutaway:boolean){
 const [w,d]=ROOMS[kind].size,H=2.65,parts:THREE.BufferGeometry[]=[];
 const box=(x:number,y:number,z:number,sx:number,sy:number,sz:number,col:number)=>{
  const src=new THREE.BoxGeometry(sx,sy,sz),g=src.toNonIndexed();src.dispose();g.translate(x,y,z);
  g.deleteAttribute('uv');const n=g.getAttribute('position').count,c=new THREE.Color(col),a=new Float32Array(n*3);
  for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));parts.push(g);
 };
 const n=Math.ceil(d/.31);
 for(let i=0;i<n;i++)box(0,-.08,-d/2+(i+.5)*d/n,w,.16,d/n-.003,i%3===0?0x776044:0x927451);
 const wall=kind==='forge'?0xa79d8a:0xb8a888,edge=0x59432d;
 box(0,H/2,-d/2-.10,w+.35,H,.20,wall);
 box(-w/2-.10,H/2,0,.20,H,d,wall);
 if(!cutaway){
  box(w/2+.10,H/2,0,.20,H,d,wall);
  for(const side of [-1,1])box(side*(w+1.4)/4,H/2,d/2+.10,(w-1.4)/2,H,.20,wall);
  box(0,2.35,d/2+.10,1.4,.60,.20,wall);
 }else{
  box(w/2+.10,.11,0,.20,.22,d,edge);
  for(const side of [-1,1])box(side*(w+1.4)/4,.11,d/2+.10,(w-1.4)/2,.22,.20,edge);
 }
 for(const x of [-w/2,w/2])box(x,H/2,-d/2,.18,H,.18,edge);
 for(const y of [.12,H-.12])box(0,y,-d/2+.015,w,.16,.12,edge);
 box(0,H-.10,-d/2+.22,w,.18,.20,edge);
 const g=mergeGeometries(parts,false)!;parts.forEach(p=>p.dispose());return g;
}
export function buildInteriorArt(kind:RoomKind,quality:InteriorQuality='medium',cutaway=true,includeShell=true):InteriorArtRoom{
 const root=new THREE.Group(),parts:THREE.BufferGeometry[]=[],material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.90});
 const near=quality==='high'||quality==='ultra',points=layout(kind,quality);
 const cache=new Map<string,THREE.BufferGeometry>();
 for(const p of points){
  let source=cache.get(p.kind);
  if(!source){source=interiorPropGeometry(p.kind,near);cache.set(p.kind,source);}
  const g=source.clone();g.rotateY(p.yaw);g.translate(p.x,p.y,p.z);parts.push(g);
 }
 cache.forEach(g=>g.dispose());
 const merged=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());
 let tris=0,meshes=0;
 if(merged){merged.computeBoundingSphere();const m=new THREE.Mesh(merged,material);m.name='interior-props';m.receiveShadow=true;m.castShadow=near;root.add(m);tris+=merged.getAttribute('position').count/3;meshes++;}
 if(includeShell){
  const g=shellGeometry(kind,cutaway),m=new THREE.Mesh(g,material);m.name='interior-preview-shell';m.receiveShadow=true;m.castShadow=near;root.add(m);tris+=g.getAttribute('position').count/3;meshes++;
 }
 let disposed=false;
 return {root,stats:{props:points.length,triangles:tris,meshes},dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});material.dispose();root.clear();}};
}
export function verifyInteriorArt(){
 const failures:string[]=[],rooms:Record<string,{props:number;triangles:number;meshes:number}>={};
 for(const room of Object.keys(ROOMS) as RoomKind[]){
  failures.push(...layoutIssues(room));
  for(const q of ['low','medium','high','ultra'] as const){
   const a=buildInteriorArt(room,q);rooms[room+'/'+q]=a.stats;
   if(a.stats.meshes>2||a.stats.triangles>18000||a.stats.triangles<1)failures.push(room+'/'+q+' budget');
   a.root.traverse(o=>{if(o instanceof THREE.Mesh){const p=o.geometry.getAttribute('position'),c=o.geometry.getAttribute('color'),n=o.geometry.getAttribute('normal');if(!p||!c||!n||p.count!==c.count||p.count!==n.count||!Array.from(p.array).every(Number.isFinite))failures.push(room+'/'+q+' geometry');}});
   a.dispose();
  }
 }
 return {failures,rooms};
}
