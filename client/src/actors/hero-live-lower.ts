import * as THREE from 'three';
import type {HeroLook} from '@shared/hero-look.ts';
import {mountHeroTrousers} from '../render/gfx/hero-trouser-binding.ts';
import {heroLeatherBoot,heroLeatherSole,heroWaistBelt} from '../render/gfx/hero-fullbody-model.ts';
import {anatomicalMesh} from '../render/gfx/anatomy-mesh.ts';
import {SKIN_TONES} from '@shared/hero-look.ts';
import {syncFootwearLayer,footwearReceipt,type FootwearReceipt} from './hero-footwear-layer.ts';
import {makeHeroBootFinish} from '../render/gfx/hero-boot-finish.ts';
import type {HeroBodyAnchors,mountHeroFullBody} from '../render/gfx/hero-fullbody-binding.ts';

/** Exact ART lower garments, fitted only to the canonical live upper candidate.
 * Original pivots, belt, hand/foot sockets and collision remain unchanged. */
export function mountLiveLower(stage:THREE.Group,a:HeroBodyAnchors,segmented:ReturnType<typeof mountHeroFullBody>,look:HeroLook,options:{dqs:boolean;waist:boolean}={dqs:false,waist:false}){
 const oldBeltVisible=segmented.belt.visible;
 const old=segmented.boots.map(mesh=>({mesh,visible:mesh.visible}));
 if(a.feet?.length!==2||old.length!==4)throw Error('missing original boot anchors');
 const replacements:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]=[],leather:typeof replacements=[];
 const footwear:{socket:THREE.Object3D|undefined;meshes:typeof replacements}[]=[];
 const receipts:FootwearReceipt[]=[];
 const syncFootwear=()=>{for(let i=0;i<footwear.length;i++){
  const layer=footwear[i]!;syncFootwearLayer(layer.socket,layer.meshes);
  receipts[i]=footwearReceipt(receipts[i],layer.socket,layer.meshes);
 }};
 let fittedBelt:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
 let trousers:ReturnType<typeof mountHeroTrousers>|undefined,finish:ReturnType<typeof makeHeroBootFinish>|undefined;
 let disposed=false;
 function dispose(){
  if(disposed)return;disposed=true;
  try{trousers?.dispose();}
  finally{
   try{finish?.dispose();}
   finally{for(const m of replacements){m.removeFromParent();m.geometry.dispose();m.material.dispose();}
    if(fittedBelt){fittedBelt.removeFromParent();fittedBelt.geometry.dispose();fittedBelt.material.dispose();}segmented.belt.visible=oldBeltVisible;
    for(const x of old)x.mesh.visible=x.visible;segmented.setLowerVisible(true);}
  }
 }
 try{
  trousers=mountHeroTrousers(stage,a,look.bottomColor,look.build);
  trousers.setVisible(true);
  if(options.dqs)trousers.setCorrection(true);
  const m=trousers.metrics(),d=trousers.deformationMetrics();
  if(!m.visible||!d.ankleFit||d.bones!==7||m.waist!==38)throw Error('invalid ankle fit');
  for(const foot of a.feet){
   const b=anatomicalMesh(heroLeatherBoot(a.shoeColor??'#4a3020','near'),.76);
   replacements.push(b);leather.push(b);
   const sole=anatomicalMesh(heroLeatherSole('near'),.9);replacements.push(sole);
   b.name='art-live-leather-boot';sole.name='art-live-leather-sole';
   for(const mesh of [b,sole]){mesh.userData.noRigBatch=true;foot.pivot.add(mesh);}
   const socket=foot.pivot.children.find(o=>o.name==='gear-boot-l'||o.name==='gear-boot-r');
   footwear.push({socket,meshes:[b,sole]});
  }
  finish=makeHeroBootFinish(leather);finish.setDetail(true);
  if(options.waist){
   fittedBelt=anatomicalMesh(heroWaistBelt({skin:SKIN_TONES[look.skin]??SKIN_TONES[1]!,hair:look.hairColor,top:look.topColor,bottom:look.bottomColor,build:look.build,female:false,age:'young'},'near'),.87);
   fittedBelt.name='art-live-fitted-waist-belt';fittedBelt.userData.noRigBatch=true;a.torso.add(fittedBelt);
   segmented.belt.visible=false;
  }
  stage.traverse(o=>{o.userData.noRigBatch=true;});
  for(const x of old)x.mesh.visible=false;
  segmented.setLowerVisible(false);
  syncFootwear();
  return {footwear:()=>receipts,sync:()=>{syncFootwear();trousers!.sync();stage.traverse(o=>{if(o.name==='art-hero-trousers-dqs')o.userData.noRigBatch=true;});},deformation:()=>trousers!.deformationMetrics(),dispose,metrics:{...m,bones:d.bones,ankleFit:d.ankleFit,beltTriangles:(fittedBelt?.geometry.index?.count??0)/3,bootMeshes:replacements.length,bootTriangles:replacements.reduce((s,m)=>s+(m.geometry.index?.count??0)/3,0)}};
 }catch(error){dispose();throw error;}
}
