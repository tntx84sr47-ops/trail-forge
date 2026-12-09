import * as THREE from 'three';
import {heroMotionStep,type HeroMotionState,type HeroMotionSample} from './hero-cinematic-motion.mjs';
/** Secondary upper-body motion only. Grounding retains sole authority over
 * body position and legs; all tool/contact animations remain unmodified.
 * Restore before the next Poser update to avoid accumulating offsets. */
export class HeroCinematicOverlay{
 private state:HeroMotionState={ready:false,speed:0,heading:0,accel:0,turn:0};
 private readonly objects:THREE.Object3D[];
 private readonly baseline:THREE.Quaternion[];
 private readonly delta=new THREE.Quaternion();
 private readonly euler=new THREE.Euler();
 private applied=false;
 constructor(torso:THREE.Object3D,head:THREE.Object3D,left:THREE.Object3D,right:THREE.Object3D){
  this.objects=[torso,head,left,right];this.baseline=this.objects.map(()=>new THREE.Quaternion());
 }
 restore(){if(!this.applied)return;for(let i=0;i<this.objects.length;i++)this.objects[i]!.quaternion.copy(this.baseline[i]!);this.applied=false;}
 reset(){this.restore();this.state={ready:false,speed:0,heading:0,accel:0,turn:0};}
 update(dt:number,speed:number,heading:number,phase:number,anim:string,on:boolean):HeroMotionSample{
  this.restore();
  // No overlay on work, crouch, carry, mounted or other action poses.
  const gait=anim==='walk'||anim==='run'||anim==='sprint';
  const s=heroMotionStep(this.state,dt,speed,heading,phase,on&&gait);
  if(!on||!gait)return s;
  const rows=[[s.pitch,s.twist,s.roll],[-s.pitch*.55,-s.twist*.72,-s.roll*.65],[s.swing,0,0],[-s.swing,0,0]];
  for(let i=0;i<this.objects.length;i++){
   const o=this.objects[i]!,v=rows[i]!;this.baseline[i]!.copy(o.quaternion);
   this.euler.set(v[0]!,v[1]!,v[2]!);this.delta.setFromEuler(this.euler);o.quaternion.multiply(this.delta);
  }
  this.applied=true;return s;
 }
}
