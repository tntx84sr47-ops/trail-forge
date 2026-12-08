import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { DungeonId } from '../../mobs/dungeon-recipes.ts';
import type { PlacedModule } from '../../mobs/dungeon-view.ts';
import { wallRelief } from './dungeon-relief-model.ts';
/** Optional shallow joints, not replacement slabs: existing painted atlas stays visible.
 * Attach only to a room's local group. No raycast, collision, shadows or floor clutter.
 * A single merged batch for at most 8 authored full wall modules. */
export function buildDungeonRelief(id:DungeonId,placed:readonly PlacedModule[]):THREE.Group{
 const group=new THREE.Group();group.name='tf-dungeon-wall-relief';
 const parts:THREE.BufferGeometry[]=[];
 const transform=new THREE.Matrix4();
 const dummy=new THREE.Object3D();
 const walls=placed.filter(m=>m.id==='wall').slice(0,8);
 for(const wall of walls){
   dummy.position.set(wall.x,wall.y,wall.z);dummy.rotation.set(0,wall.yaw,0);dummy.updateMatrix();transform.copy(dummy.matrix);
   const seed=Math.round(wall.x*31+wall.z*73+wall.y*13);
   for(const p of wallRelief(id,seed)){
     const color=new THREE.Color(p.color).multiplyScalar(.68);
     // Two edge strips per panel, with discontinuity between courses; very shallow.
     for(const [x,y,w,h] of [[0,-p.h/2,p.w,.012],[-p.w/2,0,.012,p.h]] as const){
       const g=new THREE.BoxGeometry(w,h,.014);g.translate(x,y,0);g.rotateZ(p.tilt);g.translate(p.x,p.y,.113);g.applyMatrix4(transform);
       const n=g.attributes.position.count,arr=new Float32Array(n*3);
       for(let i=0;i<n;i++){arr[i*3]=color.r;arr[i*3+1]=color.g;arr[i*3+2]=color.b;}
       g.setAttribute('color',new THREE.BufferAttribute(arr,3));parts.push(g);
     }
   }
 }
 if(parts.length){
   const geo=mergeGeometries(parts,false);for(const g of parts)g.dispose();
   if(geo){const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91}));m.raycast=()=>{};m.receiveShadow=true;group.add(m);}
 }
 return group;
}
export function disposeDungeonRelief(group:THREE.Group):void{
 group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});group.removeFromParent();
}
/** Owner decides distance/pressure; never adds detail on Low or software. */
export function showDungeonRelief(distance:number,quality:string,previousCalls:number,software:boolean){
 return !software&&(quality==='high'||quality==='ultra')&&Number.isFinite(distance)&&distance>=0&&distance<=12&&Number.isFinite(previousCalls)&&previousCalls<125;
}
