import * as THREE from 'three';
import {idleStep,makeIdleState} from './hero-idle-life.mjs';
/** This layer owns only its temporary quaternion offsets. Restore before
 * any animation update; keep the sampled rows for frozen A/B. */
export class HeroIdleOverlay{
 private state=makeIdleState();
 private sample=idleStep(this.state,0,'idle',0,false);
 private readonly objects:THREE.Object3D[];
 private readonly baseline:THREE.Quaternion[];
 private readonly euler=new THREE.Euler();
 private readonly delta=new THREE.Quaternion();
 private applied=false;
 constructor(torso:THREE.Object3D,head:THREE.Object3D,left:THREE.Object3D,right:THREE.Object3D){
  this.objects=[torso,head,left,right];this.baseline=this.objects.map(()=>new THREE.Quaternion());
 }
 restore(){if(!this.applied)return;for(let i=0;i<this.objects.length;i++)this.objects[i]!.quaternion.copy(this.baseline[i]!);this.applied=false;}
 reset(){this.restore();this.state=makeIdleState();this.sample=idleStep(this.state,0,'idle',0,false);}
 setVisible(on:boolean){
  this.restore();if(!on||!this.sample.eligible||this.sample.gate===0)return;
  for(let i=0;i<this.objects.length;i++){
   const o=this.objects[i]!,v=this.sample.rows[i]!;this.baseline[i]!.copy(o.quaternion);
   this.euler.set(v[0]!,v[1]!,v[2]!,'XYZ');this.delta.setFromEuler(this.euler);o.quaternion.multiply(this.delta);
  }
  this.applied=true;
 }
 update(dt:number,anim:string,speed:number,contact:boolean,breath:number,on:boolean){
  this.restore();this.sample=idleStep(this.state,dt,anim,speed,contact,breath);this.setVisible(on);
 }
 metrics(){return this.sample;}
}
