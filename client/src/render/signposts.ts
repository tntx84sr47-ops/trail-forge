import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { signposts, type GameState } from '@shared/index.ts';
import { paintedMaterial, boxProject } from './models.ts';
let mat:THREE.MeshStandardMaterial|null=null;
const ghostMat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.6,depthFunc:THREE.GreaterDepth,depthWrite:false});
function part(g:THREE.BufferGeometry,color:string,band:number):THREE.BufferGeometry{
  const c=new THREE.Color(color),n=g.attributes.position!.count,arr=new Float32Array(n*3);for(let i=0;i<n;i++){arr[i*3]=c.r;arr[i*3+1]=c.g;arr[i*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(arr,3));boxProject(g,1.3,band);if(!g.index)return g;const flat=g.toNonIndexed();g.dispose();return flat;
}
function merge(parts:THREE.BufferGeometry[]):THREE.BufferGeometry{const g=mergeGeometries(parts,false)!;for(const p of parts)p.dispose();return g;}
function buildPost(yaws:number[]):THREE.Mesh{
  const parts:THREE.BufferGeometry[]=[];const post=new THREE.CylinderGeometry(.10,.14,2.8,7);post.translate(0,1.4,0);parts.push(part(post,'#d4af84',0));const cap=new THREE.ConeGeometry(.2,.25,7);cap.translate(0,2.92,0);parts.push(part(cap,'#c4a47b',1));
  const boards=['#fff2d6','#e9d4a8','#f5e5bd'];yaws.slice(0,3).forEach((yaw,i)=>{const board=new THREE.BoxGeometry(.16,.34,1.25);board.translate(0,0,.78);const tip=new THREE.ConeGeometry(.26,.34,3);tip.rotateX(Math.PI/2);tip.rotateZ(Math.PI/2);tip.translate(0,0,1.55);const g=merge([part(board,boards[i]!,1),part(tip,boards[i]!,1)]);g.rotateY(yaw);g.translate(0,2.35-i*.48,0);parts.push(g);});
  const merged=merge(parts);mat??=paintedMaterial('trim_sheet');const mesh=new THREE.Mesh(merged,mat);mesh.castShadow=true;const ghost=new THREE.Mesh(merged,ghostMat);ghost.name='signpost-ghost';ghost.renderOrder=20;mesh.add(ghost);return mesh;
}
export class SignpostLayer{
  readonly group=new THREE.Group();private key='';
  update(state:GameState,heightAt:(x:number,z:number)=>number):void{
    const posts=signposts(state),key=posts.map(s=>`${s.id}:${Math.round(s.x)}:${Math.round(s.z)}`).join('|');if(key===this.key)return;this.key=key;
    for(const c of [...this.group.children]){(c as THREE.Mesh).geometry.dispose();this.group.remove(c);}
    for(const s of posts){const others=posts.filter(o=>o.id!==s.id).sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z)).map(o=>Math.atan2(o.x-s.x,o.z-s.z));const m=buildPost(others);m.position.set(s.x,heightAt(s.x,s.z),s.z);m.name=`signpost:${s.id}`;this.group.add(m);}
  }
}
