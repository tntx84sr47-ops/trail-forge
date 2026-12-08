import * as THREE from 'three';
import {sculptedFaceGroup,sculptedHumanTorso,sculptedHumanLimb,sculptedHorseBody,sculptedHorseHead,sculptedHorseLeg,disposeAnatomy} from './anatomy-mesh.ts';
import type {HumanSculpt} from './human-anatomy-model.ts';
import type {HorseAnatomyPalette} from './horse-anatomy-model.ts';

interface Replacement{parent:THREE.Object3D;old:readonly THREE.Object3D[];fresh:THREE.Object3D}
/** Explicit construction-time anchors; never guess production anatomy from
 * material or positions. Existing clothes/gear, hair, head pivot and motion
 * remain owned by the actor factory. Do not batch during replacement. */
export interface HumanAnatomyAnchors {
 head:THREE.Object3D;faceParts:readonly THREE.Object3D[];
 torso:THREE.Object3D;torsoParts:readonly THREE.Object3D[];
 /** Only full-length clothed limbs in the initial adult pilot. */
 limbs?:readonly {pivot:THREE.Object3D;parts:readonly THREE.Object3D[];kind:Parameters<typeof sculptedHumanLimb>[1]}[];
}
export interface HorseAnatomyAnchors{
 body:THREE.Object3D;bodyParts:readonly THREE.Object3D[];
 head:THREE.Object3D;headParts:readonly THREE.Object3D[];
 legs:readonly {pivot:THREE.Object3D;parts:readonly THREE.Object3D[];hind:boolean}[];
}
function replace(r:Replacement[]):()=>void{
 const hidden=new Map<THREE.Object3D,boolean>();
 for(const a of r){
   for(const old of a.old){if(old.parent!==a.parent)continue;hidden.set(old,old.visible);old.visible=false;}
   // Keep legacy meshes attached for pose/palette and easy A/B toggle;
   // prevent existing generic batchers from baking the new pilot blindly.
   a.fresh.traverse(o=>{o.userData.noRigBatch=true;});
   a.parent.add(a.fresh);
 }
 let active=true;
 return ()=>{if(!active)return;active=false;for(const a of r)disposeAnatomy(a.fresh);for(const [o,v] of hidden)o.visible=v;};
}
/** Opt-in after legacy construction/bake, BEFORE any secondary rigBatch.
 * Caller must supply exact replaceable baked groups, not head gear or sockets.
 * Return cleanup MUST run before owner disposal; never run on spirit/child rigs. */
export function mountHumanAnatomy(a:HumanAnatomyAnchors,o:HumanSculpt,iris:string,detail:'near'|'mid'='near'){
 return replace([{parent:a.head,old:a.faceParts,fresh:sculptedFaceGroup(o,detail,iris)},
 {parent:a.torso,old:a.torsoParts,fresh:sculptedHumanTorso(o,detail)},
 ...(a.limbs??[]).map(l=>({parent:l.pivot,old:l.parts,fresh:sculptedHumanLimb(o,l.kind,detail)}))]);
}
/** Procedural horse only. Supply canonical coat palette and actual base pivots.
 * Keep legacy eyes/ears/blaze/mane/tail/tack; don't install on animated GLB.
 * Rebuild on coat/marking changes, and preserve legacy cannon/hoof children
 * for paintHorse's existing positional lookup. Marking support needs QA. */
export function mountHorseAnatomy(a:HorseAnatomyAnchors,o:HorseAnatomyPalette,detail:'near'|'mid'='near'){
 return replace([{parent:a.body,old:a.bodyParts,fresh:sculptedHorseBody(o,detail)},
 {parent:a.head,old:a.headParts,fresh:sculptedHorseHead(o,detail)},
 ...a.legs.map(l=>({parent:l.pivot,old:l.parts,fresh:sculptedHorseLeg(l.hind,o,detail)}))]);
}
