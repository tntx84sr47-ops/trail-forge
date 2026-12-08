/** Expression overlay for a rig with explicitly authored, unbaked movable parts.
 * Call after the base pose. Never attach to the baked hero face or modify gameplay bones.
 */
import type {Object3D} from 'three';
import {actorSample,type PerformanceMode,type PerformanceEmotion} from './actor-performance-data.mjs';
export type FaceBindings={eyes:readonly Object3D[];brows:readonly Object3D[];mouth:Object3D;head:Object3D;chest?:Object3D;gesture?:Object3D};
export class ActorPerformance {
 private time=0;private yaw=0;private pitch=0;
 private eyes;private brows;private mouth;private head;private chest;private gesture;
 private id:string;private role:string;private b:FaceBindings;constructor(id:string,role:string,b:FaceBindings){this.id=id;this.role=role;this.b=b;
  this.eyes=b.eyes.map(o=>({o,y:o.scale.y}));
  this.brows=b.brows.map(o=>({o,y:o.position.y,z:o.rotation.z}));
  this.mouth={y:b.mouth.scale.y,x:b.mouth.scale.x};
  this.head={x:b.head.rotation.x,y:b.head.rotation.y};
  this.chest=b.chest?{y:b.chest.scale.y,z:b.chest.rotation.z}:null;
  this.gesture=b.gesture?b.gesture.rotation.z:0;
 }
 step(dt:number,mode:PerformanceMode,emotion:PerformanceEmotion,yaw=0,pitch=0){
  dt=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));this.time+=dt;
  const k=1-Math.exp(-dt*5);this.yaw+=(yaw-this.yaw)*k;this.pitch+=(pitch-this.pitch)*k;
  const p=actorSample(this.id,this.role,this.time,mode,emotion,this.yaw,this.pitch);
  for(const eye of this.eyes)eye.o.scale.y=eye.y*(1-.93*p.blink);
  for(let i=0;i<this.brows.length;i++){const b=this.brows[i]!;b.o.position.y=b.y+p.brow*.018;b.o.rotation.z=b.z+(i===0?1:-1)*p.brow*.12;}
  this.b.mouth.scale.y=this.mouth.y*(1+p.mouth*6);this.b.mouth.scale.x=this.mouth.x*(1+p.smile*.3);
  this.b.head.rotation.x=this.head.x+p.headPitch;this.b.head.rotation.y=this.head.y+p.headYaw;
  if(this.b.chest&&this.chest){this.b.chest.scale.y=this.chest.y*(1+p.breath);this.b.chest.rotation.z=this.chest.z+p.torsoRoll+p.stance*.3;}
  if(this.b.gesture)this.b.gesture.rotation.z=this.gesture+p.gesture*.35;
  return p;
 }
 reset(){
  this.time=this.yaw=this.pitch=0;
  for(const e of this.eyes)e.o.scale.y=e.y;
  for(const b of this.brows){b.o.position.y=b.y;b.o.rotation.z=b.z;}
  this.b.mouth.scale.y=this.mouth.y;this.b.mouth.scale.x=this.mouth.x;
  this.b.head.rotation.x=this.head.x;this.b.head.rotation.y=this.head.y;
  if(this.b.chest&&this.chest){this.b.chest.scale.y=this.chest.y;this.b.chest.rotation.z=this.chest.z;}
  if(this.b.gesture)this.b.gesture.rotation.z=this.gesture;
 }
}
