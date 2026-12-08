import * as THREE from 'three';
import { ART_PROP_IDS, buildArtProp, disposeArtProp, type ArtPropId, type PropCondition } from './held-prop-art.ts';

export interface PropSnapshot {
 id:string; grade?:number; condition?:PropCondition;
 /** Provided by actual equipment/pose state, never inferred from bag contents. */
 placement:'hand'|'hip'|'back';
}
export interface PropSockets { hand:THREE.Object3D; hip:THREE.Object3D; back:THREE.Object3D }
const OWN='art-prop-binding';
/** One active prop, plus explicitly equipped stowed props supplied by owner.
 * No weapon aim or animation writes. A held item is not duplicated on body.
 * Dedicated hip/back groups should be attached to existing rig pivots by LEAD.
 */
export class HeldPropVisualBinding {
 private groups=new Map<string,{key:string;mesh:THREE.Group}>();
 private readonly sockets:PropSockets;constructor(sockets:PropSockets){this.sockets=sockets;}
 sync(snapshots:readonly PropSnapshot[]):void{
   const active=snapshots.find(s=>s.placement==='hand');
   const desired=new Map<string,PropSnapshot>();
   for(const s of snapshots){
     if(!(ART_PROP_IDS as readonly string[]).includes(s.id))continue;
     if(s.placement!=='hand'&&s.id===active?.id)continue;
     if(s.placement==='hand'&&s!==active)continue;
     if(!desired.has(s.placement))desired.set(s.placement,s);
   }
   for(const [slot,current] of this.groups){
     if(!desired.has(slot)){disposeArtProp(current.mesh);this.groups.delete(slot);}
   }
   for(const [slot,s] of desired){
     const grade=Number.isFinite(s.grade)?Math.max(0,Math.min(4,Math.round(s.grade!))):0;
     const condition=s.condition??'clean';
     const key=JSON.stringify([s.id,grade,condition]);
     const socket=this.sockets[s.placement];
     const previous=this.groups.get(slot);
     if(previous?.key===key&&previous.mesh.parent===socket)continue;
     if(previous)disposeArtProp(previous.mesh);
     const mesh=buildArtProp(s.id as ArtPropId,grade,condition);
     mesh.userData[OWN]=true;
     // All stow transforms belong to rig socket owner; no guessed hand pose.
     socket.add(mesh);this.groups.set(slot,{key,mesh});
   }
 }
 clear():void{for(const value of this.groups.values())disposeArtProp(value.mesh);this.groups.clear();}
}
/** Decorative closed quiver silhouette for existing explicit quiver/archer outfit
 * state; does not report or imply ammunition. Keep hidden for toddler rigs. */
export function buildQuiverCostume():THREE.Group{
 const g=new THREE.Group();g.name='art-quiver-costume';
 const leather=new THREE.MeshStandardMaterial({color:'#68513a',roughness:.86});
 const trim=new THREE.MeshStandardMaterial({color:'#40382e',roughness:.88});
 const body=new THREE.Mesh(new THREE.CylinderGeometry(.07,.052,.36,10),leather);
 body.position.y=.18;g.add(body);
 const top=new THREE.Mesh(new THREE.CylinderGeometry(.074,.074,.045,10),trim);top.position.y=.36;g.add(top);
 const base=new THREE.Mesh(new THREE.CylinderGeometry(.058,.058,.035,10),trim);base.position.y=.02;g.add(base);
 return g;
}
