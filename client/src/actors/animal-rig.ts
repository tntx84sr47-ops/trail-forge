import * as THREE from 'three';
import {animalRate,freshAnimalSample,PoseGate,sampleAnimal} from './animal-motion';
import {HorseGaitSim,hoofWorld,horseGaitOn,horseGround,sampleHoofGround,type HorsePose} from './horse-gait';
/** Only parts explicitly listed here survive the static merge. No new materials per frame. */
export function dynamicPart(g:THREE.Group,o:THREE.Object3D):void {
  const list=(g.userData.motionParts??=[]) as THREE.Object3D[];list.push(o);
}
export function legPivot(g:THREE.Group,m:THREE.Mesh,length:number,index:number):THREE.Group{
  const pivot=new THREE.Group();pivot.position.copy(m.position);pivot.position.y+=length/2;
  m.position.set(0,-length/2,0);g.remove(m);pivot.add(m);g.add(pivot);dynamicPart(g,m);
  const legs=(g.userData.motionLegs??=[]) as THREE.Object3D[];legs[index]=pivot;return pivot;
}
/**
 * Four readable legs (thigh + shin + hoof), not single stick cylinders.
 * Positions are +X-forward body space: front/back × left/right.
 */
export function quadParts(g:THREE.Group,body:THREE.Mesh,head:THREE.Mesh,scale:number,opts?:{thick?:number;stanceX?:number;stanceZ?:number;bodyY?:number}):void {
  const thick=(opts?.thick??.07)*scale;
  const sx=(opts?.stanceX??.32)*scale;
  const sz=(opts?.stanceZ??.16)*scale;
  const bodyY=opts?.bodyY??(.55*scale);
  const thighH=.26*scale,shinH=.24*scale,hoofH=.06*scale;
  const mat=body.material;
  const slots:[[number,number],[number,number],[number,number],[number,number]]=[[sx,sz],[sx,-sz],[-sx,sz],[-sx,-sz]];
  for(let i=0;i<4;i++){
    const [lx,lz]=slots[i]!;
    const pivot=new THREE.Group();
    pivot.position.set(lx,bodyY,lz);
    const thigh=new THREE.Mesh(new THREE.CylinderGeometry(thick*1.15,thick*.95,thighH,5),mat);
    thigh.position.y=-thighH/2;
    const shin=new THREE.Mesh(new THREE.CylinderGeometry(thick*.85,thick*.7,shinH,5),mat);
    shin.position.y=-(thighH+shinH/2);
    const hoof=new THREE.Mesh(new THREE.SphereGeometry(thick*1.05,5,4),mat);
    hoof.scale.set(1.1,.55,1.35);
    hoof.position.y=-(thighH+shinH+hoofH*.35);
    pivot.add(thigh,shin,hoof);
    g.add(pivot);
    dynamicPart(g,thigh);dynamicPart(g,shin);dynamicPart(g,hoof);
    const legs=(g.userData.motionLegs??=[]) as THREE.Object3D[];legs[i]=pivot;
  }
  dynamicPart(g,head);g.userData.motionHead=head;
}
export interface FaunaState {x:number;y:number;z:number;yaw:number;fear?:number;anim?:string}
export class AnimalRigMotion {
  private readonly root:THREE.Group;private readonly kind:string;private readonly gate=new PoseGate();private readonly sample=freshAnimalSample();
  private have=false;private x=0;private y=0;private z=0;private speed=0;private vertical=0;private phase=0;
  private readonly legs:THREE.Object3D[];private readonly head?:THREE.Object3D;private readonly tail?:THREE.Object3D;
  private readonly wingL?:THREE.Object3D;private readonly wingR?:THREE.Object3D;private readonly tailRest:number;private readonly headRest:number;
  private horse:HorseGaitSim|null=null;
  private prevYaw=0;private readonly hoofGround=[0,0,0,0];
  constructor(root:THREE.Group,kind:string){this.root=root;this.kind=kind;this.legs=root.userData.motionLegs??[];this.head=root.userData.motionHead;this.tail=root.userData.motionTail;this.wingL=root.userData.wingL;this.wingR=root.userData.wingR;this.tailRest=this.tail?.rotation.y??0;this.headRest=this.head?.rotation.y??0;}
  get movementSpeed():number{return this.speed;}
  /** `speedHint` forces a faster gait (e.g. mounted Dash → gallop) when position deltas are noisy. */
  update(s:FaunaState,dt:number,distance:number,baseY=s.y,speedHint?:number):void {
    const d=this.have?Math.hypot(s.x-this.x,s.z-this.z):0;const v=dt>0&&d<Math.max(1,dt*18)?d/dt:0;
    const target=Math.max(v,speedHint??0);
    this.speed+=(target-this.speed)*Math.min(1,dt*8);this.vertical+=((this.have&&dt>0?clampY((s.y-this.y)/dt):0)-this.vertical)*Math.min(1,dt*5);
    const turn=this.have&&dt>0?Math.atan2(Math.sin(s.yaw-this.prevYaw),Math.cos(s.yaw-this.prevYaw))/dt:0;
    this.prevYaw=s.yaw;this.x=s.x;this.y=s.y;this.z=s.z;this.have=true;
    if(this.kind==='horse'&&horseGaitOn()){this.driveHorse(s,dt,baseY,turn);return;}
    if(this.kind==='horse'){this.root.userData.horseKnees=undefined;const seat=this.root.userData.horseSeat as {live?:boolean}|undefined;if(seat)seat.live=false;}
    this.phase+=dt*animalRate(this.kind,this.speed,s.fear??0);
    const tick=this.gate.tick(dt,distance);
    if(tick>0){sampleAnimal(this.sample,this.kind,this.phase,this.speed,s.fear??0,this.vertical);const p=this.sample;
      if(this.legs[0])this.legs[0].rotation.z=p.leg0;if(this.legs[1])this.legs[1].rotation.z=p.leg1;if(this.legs[2])this.legs[2].rotation.z=p.leg2;if(this.legs[3])this.legs[3].rotation.z=p.leg3;
      if(this.head)this.head.rotation.y=this.headRest+p.head;if(this.tail)this.tail.rotation.y=this.tailRest+p.tail;
      if(this.wingL)this.wingL.rotation.x=p.wing;if(this.wingR)this.wingR.rotation.x=-p.wing;
    }
    const p=this.sample;this.root.position.set(s.x,baseY+p.bob,s.z);// Procedural animals have +X forward; simulation yaw has +Z forward.
    this.root.rotation.set(p.roll,s.yaw-Math.PI/2,p.pitch);
  }
  /** Anatomical horse: planted hooves, gait clock, topline rock. Replaces the sine legs. */
  private driveHorse(s:FaunaState,dt:number,baseY:number,turn:number):void {
    const sim=this.horse??=new HorseGaitSim();
    const scale=Math.max(0.25,this.root.scale.x||1);
    const groundAt=horseGround();
    const ground=groundAt?this.hoofGround:null;
    if(groundAt&&ground)sampleHoofGround(ground,s.x,s.z,s.y,s.yaw,scale,groundAt);
    const shot=typeof window!=='undefined'?(window as unknown as {__tfHorseShot?:{phase?:number}}).__tfHorseShot:undefined;
    sim.holdPhase(shot&&typeof shot.phase==='number'?shot.phase:null);
    const pose:HorsePose=sim.update(dt,this.speed,scale,turn,ground,s.fear??0);
    const knees=this.root.userData.horseKnees as number[]|undefined??(this.root.userData.horseKnees=[0,0,0,0]);
    const kneeLegs=this.root.userData.kneeLegs as {knee:THREE.Object3D}[]|undefined;
    for(let i=0;i<4;i++){
      const hoof=pose.hooves[i]!;
      if(this.legs[i])this.legs[i]!.rotation.z=hoof.hip;
      knees[i]=hoof.knee;
      const knee=kneeLegs?.[i]?.knee;
      if(knee)knee.rotation.z=hoof.knee;
    }
    if(this.head){this.head.rotation.z=pose.head;this.head.rotation.y=this.headRest+pose.look;}
    if(this.tail)this.tail.rotation.y=this.tailRest+pose.tail;
    this.root.position.set(s.x,baseY+pose.bob*scale,s.z);
    this.root.rotation.set(pose.roll,s.yaw-Math.PI/2,pose.pitch);
    const seat=this.root.userData.horseSeat as {y:number;pitch:number;roll:number;loin:number;lead:number;hands:number;live:boolean}|undefined??(this.root.userData.horseSeat={y:0,pitch:0,roll:0,loin:0,lead:1,hands:0,live:true});
    seat.y=pose.bob*scale;seat.pitch=pose.pitch;seat.roll=pose.roll;seat.loin=pose.loin;seat.lead=pose.lead;seat.hands=pose.head;seat.live=true;
    const loin=this.root.userData.horseLoin as {rotation:{z:number}}|undefined;
    this.root.userData.horseLoinAngle=pose.loin;
    if(loin)loin.rotation.z=pose.loin;
    const lands=this.root.userData.horseLandings as {x:number;y:number;z:number}[]|undefined??(this.root.userData.horseLandings=[] as {x:number;y:number;z:number}[]);
    const hooves=this.root.userData.horseHoofPos as {x:number;y:number;z:number}[]|undefined??(this.root.userData.horseHoofPos=[{x:0,y:0,z:0},{x:0,y:0,z:0},{x:0,y:0,z:0},{x:0,y:0,z:0}]);
    lands.length=0;
    for(let i=0;i<4;i++){
      const hoof=pose.hooves[i]!;
      const w=hoofWorld(s.x,s.z,s.yaw,scale,i,hoof.forward);
      const spot=hooves[i]!;
      spot.x=w.x;spot.y=baseY;spot.z=w.z;
      if(pose.speed>0.35&&hoof.landed)lands.push({x:w.x,y:baseY,z:w.z});
    }
    const info=this.root.userData.horseGait as {phase:number;speed:number;gait:string;suspension:number;bob:number;pitch:number;head:number;loin:number;lead:number;walk:number;trot:number;canter:number;gallop:number}|undefined??(this.root.userData.horseGait={phase:0,speed:0,gait:'idle',suspension:0,bob:0,pitch:0,head:0,loin:0,lead:1,walk:0,trot:0,canter:0,gallop:0});
    info.phase=pose.phase;info.speed=pose.speed;info.gait=pose.gait;info.suspension=pose.suspension;info.bob=pose.bob;info.pitch=pose.pitch;info.head=pose.head;info.loin=pose.loin;info.lead=pose.lead;
    info.walk=pose.weights.walk;info.trot=pose.weights.trot;info.canter=pose.weights.canter;info.gallop=pose.weights.gallop;
    if(typeof window!=='undefined'){
      const pub=(window as unknown as {__tfHorseGait?:{speed:number;gait:string;suspension:number;bob:number;root?:object}}).__tfHorseGait??= {speed:-1,gait:'idle',suspension:0,bob:0};
      if(pub.root===this.root||pose.speed>=pub.speed){pub.root=this.root;pub.speed=pose.speed;pub.gait=pose.gait;pub.suspension=pose.suspension;pub.bob=pose.bob;}
    }
  }
}
function clampY(x:number):number{return Math.max(-8,Math.min(8,x));}
export function faunaMotion(g:THREE.Group,kind:string):AnimalRigMotion{return (g.userData.g2Motion??=new AnimalRigMotion(g,kind)) as AnimalRigMotion;}
/** Reparent close head ornaments before baking; static body remains merged. */
export function finishQuadHead(g:THREE.Group):void {
  const head=g.userData.motionHead as THREE.Object3D|undefined;if(!head||!g.userData.motionLegs)return;
  const parts=(g.userData.motionParts??[]) as THREE.Object3D[];
  const extra=g.children.filter(o=>o!==head&&(o as THREE.Mesh).isMesh&&!parts.includes(o)&&o.position.x>=head.position.x*.7&&o.position.y>=head.position.y*.75);
  if(!extra.length)return;
  g.updateMatrixWorld(true);for(const o of extra){head.attach(o);dynamicPart(g,o);}
}
