import * as THREE from 'three';
import { buildArtProp, disposeArtProp, type ArtPropId } from './held-prop-art.ts';
import { buildArmorPiece } from './armor-visual-recipes.ts';
import { buildSupplementalGear } from './supplemental-worn-gear.ts';

const RECIPES={
 craft_bow:'bow',craft_sling:'sling',craft_axe:'axe',craft_hide_vest:'hide_vest',
 craft_trail_boots:'trail_boots',craft_leather_gloves:'leather_gloves',craft_ranger_bag:'ranger_bag',
 craft_field_hat:'field_hat',craft_plank:'plank',craft_iron_sheet:'iron_sheet',
 craft_canvas_coat:'canvas_coat',craft_canvas_pack:'canvas_pack',craft_waxed_boots:'waxed_boots',
 craft_work_gloves:'work_gloves'
} as const;
export type WorkpieceId=typeof RECIPES[keyof typeof RECIPES];
export type WorkpieceStage='blank'|'shaped'|'finishing'|'finished';
export interface WorkpieceJob{key:string;recipeId:string;progress:number;duration:number;completed:boolean;grade?:number}
/** Completion is an authoritative event, never inferred from timer alone. */
export function workpieceStage(job:WorkpieceJob):WorkpieceStage{
 if(job.completed)return 'finished';
 const p=Number.isFinite(job.progress)&&Number.isFinite(job.duration)&&job.duration>0?Math.max(0,Math.min(1,job.progress/job.duration)):0;
 return p<1/3?'blank':p<2/3?'shaped':'finishing';
}
export function workpieceId(recipeId:string):WorkpieceId|undefined{
 return Object.prototype.hasOwnProperty.call(RECIPES,recipeId)?RECIPES[recipeId as keyof typeof RECIPES]:undefined;
}
function genericWorkpiece(id:WorkpieceId,stage:WorkpieceStage):THREE.Group{
 const g=new THREE.Group();g.name='workpiece:'+id+':'+stage;
 const wood=id==='bow'||id==='axe'||id==='plank',metal=id==='iron_sheet',fiber=id==='sling';
 const color=wood?'#a58253':metal?'#8d9089':fiber?'#b9a17c':'#83644a';
 const mat=new THREE.MeshStandardMaterial({color,roughness:metal?.55:.88,metalness:metal?.45:0});
 const edge=new THREE.MeshStandardMaterial({color:wood?'#6a5137':metal?'#b2b5ad':'#bba080',roughness:.82});
 const part=(w:number,h:number,d:number,x:number,y:number,z:number,m:THREE.Material,rot=0)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.rotation.z=rot;g.add(mesh);
 };
 // Stages are deliberately generic artistic silhouettes, not manufacturing instructions.
 if(stage==='blank'){
   part(.22,.035,.28,0,0,0,mat);
   part(.16,.025,.22,.025,.03,-.018,edge);
 }else if(stage==='shaped'){
   part(.13,.035,.26,-.055,0,0,mat,.1);
   part(.10,.03,.23,.065,.025,0,mat,-.12);
 }else if(stage==='finishing'){
   part(.19,.06,.26,0,0,0,mat);
   part(.16,.012,.21,0,.035,0,edge);
 }else{
   part(.20,.045,.29,0,0,0,mat);
   part(.18,.008,.27,0,.027,0,edge);
 }
 // Materials are intentionally instance-owned.
 for(const m of [mat,edge])if(!g.children.some(o=>o instanceof THREE.Mesh&&o.material===m))m.dispose();
 return g;
}
function make(id:WorkpieceId,stage:WorkpieceStage,grade:number):{mesh:THREE.Group;cachedMaterials:boolean}{
 if(stage!=='finished')return {mesh:genericWorkpiece(id,stage),cachedMaterials:false};
 if(id==='bow'||id==='sling'||id==='axe')return {mesh:buildArtProp(id as ArtPropId,grade),cachedMaterials:false};
 const supplement=buildSupplementalGear(id,grade);
 if(supplement)return {mesh:supplement,cachedMaterials:true};
 if(id==='hide_vest'||id==='trail_boots'||id==='leather_gloves'){
   const slot=id==='hide_vest'?'chest':id==='trail_boots'?'feet':'hands';
   return {mesh:buildArmorPiece('t1_trail',slot,grade),cachedMaterials:true};
 }
 // No pretend exact model for old bag until registry supplies one.
 return {mesh:genericWorkpiece(id,stage),cachedMaterials:false};
}
/** Parent must be an existing bench/display/left-hand art socket. The right-hand
 * craft tool is not replaced. Clear when job leaves, changes or player moves away.
 * Grade is revealed only after completion, not while crafting.
 */
export class CraftWorkpieceVisual {
 private current:{key:string;mesh:THREE.Group;cachedMaterials:boolean}|undefined;
 private readonly socket:THREE.Object3D;constructor(socket:THREE.Object3D){this.socket=socket;}
 sync(job:WorkpieceJob|null):void{
   const id=job&&workpieceId(job.recipeId);
   if(!job||!id){this.clear();return;}
   const stage=workpieceStage(job);
   const grade=stage==='finished'&&Number.isFinite(job.grade)?Math.max(0,Math.min(4,Math.round(job.grade!))):0;
   const key=JSON.stringify([job.key,id,stage,grade]);
   if(this.current?.key===key&&this.current.mesh.parent===this.socket)return;
   this.clear();const item=make(id,stage,grade);
   this.socket.add(item.mesh);this.current={key,...item};
 }
 clear():void{
   const old=this.current;if(!old)return;
   if(old.cachedMaterials){
     const geos=new Set<THREE.BufferGeometry>();
     old.mesh.traverse(o=>{if(o instanceof THREE.Mesh)geos.add(o.geometry);});
     for(const geo of geos)geo.dispose();old.mesh.removeFromParent();
   }else disposeArtProp(old.mesh);
   this.current=undefined;
 }
}
