import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import {thornStations,thornCharge,THORN_CHARGE_SECONDS,THORN_TOUCH_RADIUS} from '@shared/combat/boss-thorn-queen.ts';
type Marker={root:THREE.Group;cap:THREE.MeshStandardMaterial;ring:THREE.MeshBasicMaterial;fill:THREE.Mesh;stem:THREE.MeshStandardMaterial};
/** Client-only readable prototype: dark bud -> charging ring -> luminous mushroom. */
export class ThornMushroomRender{
 private readonly root=new THREE.Group();
 private readonly entries=new Map<string,Marker[]>();
 private readonly capGeo=new THREE.SphereGeometry(.38,12,7,0,Math.PI*2,0,Math.PI*.6);
 private readonly stemGeo=new THREE.CylinderGeometry(.11,.16,.65,8);
 private readonly ringGeo=new THREE.RingGeometry(THORN_TOUCH_RADIUS-.09,THORN_TOUCH_RADIUS,32);
 private readonly fillGeo=new THREE.RingGeometry(.55,.65,32);
 private readonly heightAt:(x:number,z:number)=>number;
 constructor(parent:THREE.Object3D,heightAt:(x:number,z:number)=>number){this.heightAt=heightAt;this.root.name='thorn-glow-mushrooms';parent.add(this.root);}
 private create():Marker{
  const root=new THREE.Group(),cap=new THREE.MeshStandardMaterial({color:0x66517a,emissive:0x2a173e,emissiveIntensity:.2}),stem=new THREE.MeshStandardMaterial({color:0x978d72});
  const ring=new THREE.MeshBasicMaterial({color:0xb5a2d1,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false});
  const capMesh=new THREE.Mesh(this.capGeo,cap);capMesh.position.y=.65;
  const stemMesh=new THREE.Mesh(this.stemGeo,stem);stemMesh.position.y=.325;
  const r=new THREE.Mesh(this.ringGeo,ring);r.rotation.x=-Math.PI/2;r.position.y=.04;
  const fill=new THREE.Mesh(this.fillGeo,new THREE.MeshBasicMaterial({color:0xf9d78b,side:THREE.DoubleSide,depthWrite:false}));fill.rotation.x=-Math.PI/2;fill.position.y=.07;fill.visible=false;
  root.add(stemMesh,capMesh,r,fill);this.root.add(root);return {root,cap,stem,ring,fill};
 }
 update(state:GameState){
  const alive=new Set<string>();
  for(const b of state.combat?.bosses??[]){
   if(b.id!=='boss_thorn_queen'||b.mode==='calmed'||b.mode==='defeated')continue;
   alive.add(b.uid);let markers=this.entries.get(b.uid);
   if(!markers){markers=Array.from({length:4},()=>this.create());this.entries.set(b.uid,markers);}
   thornStations(b.home).forEach((p,i)=>{
    const m=markers![i]!,q=thornCharge(b,i)/THORN_CHARGE_SECONDS,lit=q>=1;
    m.root.position.set(p.x,this.heightAt(p.x,p.z),p.z);
    m.cap.color.setHex(lit?0xead185:0x66517a);m.cap.emissive.setHex(lit?0xffd27d:0x2a173e);m.cap.emissiveIntensity=lit?1.2:.2+q*.8;
    m.ring.color.setHex(lit?0xffd27d:0xb5a2d1);m.ring.opacity=lit?.95:.7;
    m.fill.visible=q>0&&!lit;m.fill.scale.setScalar(1+q*1.4);
   });
  }
  for(const [id,markers] of this.entries)if(!alive.has(id)){this.remove(markers);this.entries.delete(id);}
 }
 private remove(markers:Marker[]){for(const m of markers){m.root.removeFromParent();m.cap.dispose();m.stem.dispose();m.ring.dispose();(m.fill.material as THREE.Material).dispose();}}
 dispose(){for(const m of this.entries.values())this.remove(m);this.entries.clear();this.capGeo.dispose();this.stemGeo.dispose();this.ringGeo.dispose();this.fillGeo.dispose();this.root.removeFromParent();}
}
