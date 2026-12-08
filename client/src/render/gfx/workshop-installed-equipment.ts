import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WORKSHOP_SPEC, type WorkshopId } from './workshop-art-spec.ts';
import { attachmentBoxes, attachmentSlot, WORKSHOP_ATTACHMENTS, type WorkshopAttachmentView } from './workshop-attachment-spec.ts';
const TAG='workshop-installed-equipment';
/** This layer receives only actually installed equipment; never reads inventory
 * or grants stats. All visible attachments bake to one mesh. */
export function buildInstalledEquipment(id:WorkshopId,installed:readonly WorkshopAttachmentView[]):THREE.Group{
 const group=new THREE.Group();group.name=TAG;
 if(id==='campfire'||id==='furnace')return group;
 const [w,h,d]=WORKSHOP_SPEC[id].size;
 const slots=new Set<string>(),geos:THREE.BufferGeometry[]=[];
 for(const a of installed){
   if(!WORKSHOP_ATTACHMENTS.includes(a.kind)||!Number.isInteger(a.tier)||a.tier<1||a.tier>5||!Number.isFinite(a.condition))continue;
   const slot=attachmentSlot(a.kind);
   if(slots.has(slot))continue;slots.add(slot);
   for(const b of attachmentBoxes(a.kind,a.tier,w,h,d)){
     const original=new THREE.BoxGeometry(b.w,b.h,b.d);original.translate(b.x,b.y,b.z);
     const g=original.toNonIndexed();original.dispose();
     const c=new THREE.Color(b.color).lerp(new THREE.Color('#4c4439'),(1-Math.max(0,Math.min(1,a.condition)))*.45);
     const n=g.attributes.position.count,colors=new Float32Array(n*3);
     for(let i=0;i<n;i++){colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;}
     g.setAttribute('color',new THREE.BufferAttribute(colors,3));geos.push(g);
   }
 }
 if(geos.length){
   const geo=mergeGeometries(geos,false);for(const g of geos)g.dispose();
   if(geo){const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));mesh.castShadow=false;mesh.receiveShadow=true;mesh.raycast=()=>{};group.add(mesh);}
 }
 return group;
}
export function disposeInstalledEquipment(group:THREE.Group):void{
 group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});group.removeFromParent();
}
/** One slot update at a time, no per-frame rebuilding. The caller owns actual
 * placement, collision, recipe gating and save. Do not stack this over decor
 * occupying the same tabletop zone; budget this as an extra draw. */
export class WorkshopEquipmentVisual {
 private group:THREE.Group|undefined;
 private key='';
 private readonly parent:THREE.Object3D;private readonly id:WorkshopId;constructor(parent:THREE.Object3D,id:WorkshopId){this.parent=parent;this.id=id;}
 sync(installed:readonly WorkshopAttachmentView[],visible:boolean):void{
   const key=JSON.stringify(installed);
   if(key!==this.key||!this.group){this.clear();this.group=buildInstalledEquipment(this.id,installed);this.parent.add(this.group);this.key=key;}
   this.group.visible=visible;
 }
 clear():void{if(this.group)disposeInstalledEquipment(this.group);this.group=undefined;this.key='';}
}
