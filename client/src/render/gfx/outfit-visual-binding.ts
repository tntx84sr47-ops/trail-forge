import * as THREE from 'three';
import { ARMOR_FAMILIES, buildArmorPiece, type ArmorFamily, type ArmorPiece } from './armor-visual-recipes.ts';
import { buildSupplementalGear } from './supplemental-worn-gear.ts';

export type VisualSlot=ArmorPiece|'bag';
export interface VisualWorn { id:string; grade?:number }
/** Adapter provided by ITEMS: the current actual equipped item -> optional art recipe.
 * No game IDs are invented and nothing is inferred from inventory or profession. */
export interface OutfitSnapshot {
 worn:Partial<Record<VisualSlot,VisualWorn>>;
 familyFor?:(id:string,slot:ArmorPiece)=>ArmorFamily|undefined;
}
const sockets:Record<VisualSlot,readonly {name:string;side:-1|1}[]>={
 head:[{name:'gear-hat',side:1}],
 chest:[{name:'gear-vest',side:1}],
 legs:[{name:'gear-pants',side:1}],
 hands:[{name:'gear-glove-l',side:-1},{name:'gear-glove-r',side:1}],
 feet:[{name:'gear-boot-l',side:-1},{name:'gear-boot-r',side:1}],
 bag:[{name:'gear-bag',side:1}]
};
const OWN='art-outfit-pilot';
function disposeOwned(group:THREE.Object3D){
 const geometries=new Set<THREE.BufferGeometry>();
 group.traverse(o=>{if(o instanceof THREE.Mesh)geometries.add(o.geometry);});
 for(const g of geometries)g.dispose();
 group.removeFromParent();
}
/** Call after legacy wearGear on equipment changes ONLY, not each frame.
 * Caller must ensure the legacy path does not render the same new IDs.
 * Existing meshes are deliberately not removed; only this adapter's children.
 * Keep off spirit rigs (their existing material override mutates shared materials).
 */
export class OutfitVisualBinding {
 private keys=new Map<string,string>();
 private readonly root:THREE.Object3D;constructor(root:THREE.Object3D){this.root=root;}
 sync(snapshot:OutfitSnapshot){
   for(const slot of Object.keys(sockets) as VisualSlot[]){
     const item=snapshot.worn[slot];
     const grade=Number.isFinite(item?.grade)?Math.max(0,Math.min(4,Math.round(item!.grade!))):0;
     const family=item&&slot!=='bag'?snapshot.familyFor?.(item.id,slot):undefined;
     const validFamily=family&&ARMOR_FAMILIES.includes(family)?family:undefined;
     const key=item?JSON.stringify([item.id,grade,validFamily??null]):'';
     for(const entry of sockets[slot]){
       const socket=this.root.getObjectByName(entry.name);
       if(!socket)continue;
       const existing=socket.children.find(c=>c.userData[OWN]===true);
       if(this.keys.get(entry.name)===key&&existing?.parent===socket)continue;
       // Legacy wearGear may have cleared the previous child and disposed its geometry.
       if(existing)disposeOwned(existing);
       this.keys.set(entry.name,key);
       if(!item)continue;
       const mesh=validFamily&&slot!=='bag'?buildArmorPiece(validFamily,slot,grade,entry.side):buildSupplementalGear(item.id,grade);
       if(!mesh)continue;
       // Legacy supplemental glove meshes are right-handed; mirror the left.
       if(!validFamily&&slot==='hands'&&entry.side===-1)mesh.scale.x=-1;
       mesh.userData[OWN]=true;
       socket.add(mesh);
     }
   }
 }
 clear(){
   for(const entries of Object.values(sockets))for(const entry of entries){
     const socket=this.root.getObjectByName(entry.name);
     if(socket)for(const child of [...socket.children])if(child.userData[OWN]===true)disposeOwned(child);
   }
   this.keys.clear();
 }
}
