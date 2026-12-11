import * as THREE from 'three';
import type {HeroLook} from '@shared/hero-look.ts';
import {mountHeroTrousers} from '../render/gfx/hero-trouser-binding.ts';
import {heroLeatherBoot,heroLeatherSole} from '../render/gfx/hero-fullbody-model.ts';
import {anatomicalMesh} from '../render/gfx/anatomy-mesh.ts';
import {makeHeroBootFinish} from '../render/gfx/hero-boot-finish.ts';
import type {HeroBodyAnchors,mountHeroFullBody} from '../render/gfx/hero-fullbody-binding.ts';

/** Exact ART lower garments, fitted only to the canonical live upper candidate.
 * Original pivots, belt, hand/foot sockets and collision remain unchanged. */
export function mountLiveLower(stage:THREE.Group,a:HeroBodyAnchors,segmented:ReturnType<typeof mountHeroFullBody>,look:HeroLook){
 const old=segmented.boots.map(mesh=>({mesh,visible:mesh.visible}));
 if(a.feet?.length!==2||old.length!==4)throw Error('missing original boot anchors');
 const replacements:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]=[],leather:typeof replacements=[];
 let trousers:ReturnType<typeof mountHeroTrousers>|undefined,finish:ReturnType<typeof makeHeroBootFinish>|undefined;
 let disposed=false;
 function dispose(){
  if(disposed)return;disposed=true;
  try{trousers?.dispose();}
  finally{
   try{finish?.dispose();}
   finally{for(const m of replacements){m.removeFromParent();m.geometry.dispose();m.material.dispose();}
    for(const x of old)x.mesh.visible=x.visible;segmented.setLowerVisible(true);}
  }
 }
 try{
  trousers=mountHeroTrousers(stage,a,look.bottomColor,look.build);
  trousers.setVisible(true);
  const m=trousers.metrics(),d=trousers.deformationMetrics();
  if(!m.visible||!d.ankleFit||d.bones!==7||m.waist!==38)throw Error('invalid ankle fit');
  for(const foot of a.feet){
   const b=anatomicalMesh(heroLeatherBoot(a.shoeColor??'#4a3020','near'),.76);
   replacements.push(b);leather.push(b);
   const sole=anatomicalMesh(heroLeatherSole('near'),.9);replacements.push(sole);
   b.name='art-live-leather-boot';sole.name='art-live-leather-sole';
   for(const mesh of [b,sole]){mesh.userData.noRigBatch=true;foot.pivot.add(mesh);}
  }
  finish=makeHeroBootFinish(leather);finish.setDetail(true);
  stage.traverse(o=>{o.userData.noRigBatch=true;});
  for(const x of old)x.mesh.visible=false;
  segmented.setLowerVisible(false);
  return {sync:()=>trousers!.sync(),dispose,metrics:{...m,bones:d.bones,ankleFit:d.ankleFit,bootMeshes:replacements.length,bootTriangles:replacements.reduce((s,m)=>s+(m.geometry.index?.count??0)/3,0)}};
 }catch(error){dispose();throw error;}
}
