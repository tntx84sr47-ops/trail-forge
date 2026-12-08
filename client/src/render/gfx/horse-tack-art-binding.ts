import * as THREE from 'three';
import type { GearSlot,WornGear } from '../../../../shared/horse-gear.ts';
import { tackArtPieces,tackArtKey,tackDetail } from './horse-tack-art-spec.ts';
import { buildTackArt,disposeTackArt,type TackMeshMap } from './horse-tack-art-mesh.ts';

export interface TackArtState{
 worn:Partial<Record<GearSlot,WornGear>>;tamed:boolean;adult:boolean;
 distance:number;pressure:number;batterySaver:boolean;
 /** False for GLB horse until its own animated sockets are supplied. */
 proceduralVisible:boolean;
}
/** The rig owner supplies explicitly tagged legacy tack and procedural pivots
 * BEFORE batchRig; after baking, do not hide meshes by shared material color.
 * An empty/missing snapshot must never invent installed equipment. */
export class HorseTackArtBinding{
 private key='';private meshes:TackMeshMap=new Map();
 private readonly body:THREE.Group;private readonly head:THREE.Object3D;private readonly hooves:readonly THREE.Object3D[];private readonly legacyVisible:(on:boolean)=>void;constructor(body:THREE.Group,head:THREE.Object3D,hooves:readonly THREE.Object3D[],legacyVisible:(on:boolean)=>void){this.body=body;this.head=head;this.hooves=hooves;this.legacyVisible=legacyVisible;}
 sync(state:TackArtState):void{
   const detail=tackDetail(state.distance,state.pressure,state.batterySaver);
   if(!state.proceduralVisible||!detail){this.clear();this.legacyVisible(state.tamed&&state.adult);return;}
   const pieces=tackArtPieces(state.worn,state.tamed,state.adult);
   const key=tackArtKey(pieces,detail);
   if(key===this.key)return;
   this.clear();
   this.legacyVisible(false);
   const meshes=buildTackArt(pieces,detail);
   for(const [anchor,m] of meshes){
     const parent=anchor==='body'?this.body:anchor==='head'?this.head:this.hooves[Number(anchor.slice(4))];
     if(!parent){m.geometry.dispose();m.material.dispose();meshes.delete(anchor);continue;}
     parent.add(m);
   }
   this.meshes=meshes;this.key=key;
 }
 clear():void{disposeTackArt(this.meshes);this.key='';}
 dispose():void{this.clear();this.legacyVisible(true);}
}
