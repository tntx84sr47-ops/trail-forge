/** Reusable workshop presentation: visible intermediate workpiece and confirmed result.
 * Caller owns station placement, actual craft queue and the authoritative result event.
 */
import * as THREE from 'three';
import {matFor} from './materials';
import {ART_WORN_IDS,ART_HELD_IDS,wornArt,heldArt,type ArtWornId,type ArtHeldId} from './equipment-art';
import {craftReceipt} from './craft-progression-art';
const WORN=new Set<string>(ART_WORN_IDS),HELD=new Set<string>(ART_HELD_IDS);
export class CraftWorkpiece{
 readonly root=new THREE.Group();
 private raw=new THREE.Group();private finished:THREE.Object3D|null=null;private item='';private t=0;private result=false;
 constructor(){
  this.root.name='craft-workpiece';this.root.add(this.raw);this.root.visible=false;
  const cloth=new THREE.Mesh(new THREE.BoxGeometry(.48,.035,.33),matFor('cloth','#aa9b78'));
  const leather=new THREE.Mesh(new THREE.BoxGeometry(.33,.045,.24),matFor('leather','#926746'));leather.position.set(.07,.045,.02);
  const cord=new THREE.Mesh(new THREE.TorusGeometry(.10,.012,5,18),matFor('cloth','#c0a67b'));cord.rotation.x=Math.PI/2;cord.position.set(-.15,.07,.04);
  const blank=new THREE.Mesh(new THREE.BoxGeometry(.36,.065,.08),matFor('wood','#986c42'));blank.position.set(.03,.07,-.10);
  const metal=new THREE.Mesh(new THREE.BoxGeometry(.25,.06,.15),matFor('iron','#7f8988'));metal.position.set(.12,.045,-.09);
  this.raw.add(cloth,leather,cord,blank,metal);
 }
 private clearResult(){
  if(!this.finished)return;this.root.remove(this.finished);
  this.finished.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});this.finished=null;
 }
 begin(item:string){
  if(this.item===item&&!this.result)return;
  this.clearResult();this.item=item;this.t=0;this.result=false;
  this.root.visible=!!item;this.raw.visible=!!item;this.raw.scale.setScalar(1);
  const indices=item==='sling'?[1,2]:item==='bow'?[2,3]:item==='hammer'?[3,4]:WORN.has(item)?[0,1,2]:[3];
  this.raw.children.forEach((o,i)=>o.visible=indices.includes(i));
 }
 update(progress:number,dt:number){
  if(!this.root.visible)return;
  if(this.result){this.t+=Math.max(0,Math.min(.1,dt));if(this.finished){this.finished.rotation.y+=dt*.65;this.finished.position.y=.19+Math.sin(this.t*2)*.012;}if(this.t>2.6)this.hide();}
  else{const p=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));this.raw.scale.setScalar(1-.14*p);}
 }
 confirmed(ev:Parameters<typeof craftReceipt>[0]){
  const r=craftReceipt(ev);if(!r)return false;
  this.clearResult();
  if(WORN.has(r.item))this.finished=wornArt(r.item as ArtWornId,r.grade);
  else if(HELD.has(r.item))this.finished=heldArt(r.item as ArtHeldId);
  else{this.hide();return false;}
  const box=new THREE.Box3().setFromObject(this.finished),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),scale=.64/Math.max(.01,size.x,size.y,size.z);
  const pivot=new THREE.Group();this.finished.position.copy(center.multiplyScalar(-1));pivot.add(this.finished);pivot.scale.setScalar(scale);pivot.position.y=.19;
  this.finished=pivot;this.root.add(pivot);this.raw.visible=false;this.root.visible=true;this.result=true;this.t=0;this.item=r.item;return true;
 }
 hide(){this.root.visible=false;this.raw.visible=false;this.result=false;this.item='';this.clearResult();}
 dispose(){this.hide();this.raw.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});this.root.removeFromParent();}
}
