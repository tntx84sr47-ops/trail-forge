import type * as THREE from 'three';
import type {PoseVec,RigJoints} from './pose';
import {actionDuration,actionForEvent,actionSample,type ActionKind,type MotionEvent,type ActionSample} from './action-motion';
import {angleDelta,clamp,smooth} from './locomotion';
import {animationGround} from './grounding';
import {PeopleBlend,addSamples,armsAreSet,gestureAt,peopleGait,peopleGesture,peopleIdle,peopleLook,peopleOn,peopleTurn,profileScale} from './people-motion';
const WORK = new Set(['work','chop','mine','swing_axe','swing_pick','use_tool','harvest']);
/** Event-driven overlays retain the original shared simulation as the source of truth. */
export class CharacterMotion {
  freeFeet=false;
  private kind:ActionKind|null=null;private elapsed=0;private duration=.8;private hit=false;
  private workT=-1;private workCycle=1;private craftT=-1;private lastAnim='idle';private idleTime=0;private gazeT=0;private yaw=0;private pitch=0;
  private readonly sample:ActionSample={windup:0,strike:0,recovery:0,weight:0};
  private readonly people=new PeopleBlend();private lifeT=0;private prevYawP=0;private haveYaw=false;
  private readonly hair:THREE.Object3D|undefined;private hairRest=0;private hairV=0;private hairAngle=0;
  private bag:THREE.Object3D|undefined;private bagRest=0;private bagAngle=0;
  private readonly root:THREE.Object3D;private readonly profile:'adult'|'child'|'toddler';
  constructor(j:RigJoints,root:THREE.Object3D,profile:'adult'|'child'|'toddler'){
    void j;this.root=root;this.profile=profile;
    this.hair=root.getObjectByName('ponytail');this.hairRest=this.hair?.rotation.x??0;
    this.bag=root.getObjectByName('backpack');this.bagRest=this.bag?.rotation.x??0;
  }
  work(t:number,cycle:number,craftProgress:number):void {this.workT=t;this.workCycle=Math.max(.1,cycle);this.craftT=craftProgress;}
  event(ev:MotionEvent,tool?:string|null):void {
    const k=actionForEvent(ev,tool);if(!k)return;this.start(k,k==='eat'||k==='drink'||k==='capture'||k==='clap'||k==='lasso'||k==='net'?0:.58);
  }
  private start(k:ActionKind,p=0):void{this.kind=k;this.duration=actionDuration(k);this.elapsed=this.duration*p;this.hit=p===.58;}
  update(target:PoseVec,anim:string,phase:number,speed:number,dt:number):boolean {
    const prev=this.lastAnim;this.lastAnim=anim;
    if(anim==='ride_horse'&&prev!=='ride_horse')this.start('mount');else if(prev==='ride_horse'&&anim!=='ride_horse')this.start('dismount');
    if(anim==='idle'&&speed<.15)this.idleTime+=dt;else this.idleTime=0;
    this.freeFeet=this.profile==='toddler'&&this.idleTime>=8&&((this.idleTime-8)%12)/12<.2;
    this.gazeT+=dt;if(this.gazeT>=.2){this.gazeT=0;const g=animationGround();const interest=g?.interest?.(this.root.position.x,this.root.position.z);if(interest){this.yaw=clamp(angleDelta(Math.atan2(interest.x-this.root.position.x,interest.z-this.root.position.z),this.root.rotation.y),-1.05,1.05);this.pitch=clamp(-Math.atan2(interest.y-this.root.position.y-1.3,Math.hypot(interest.x-this.root.position.x,interest.z-this.root.position.z)),-.35,.35);}else{this.yaw=0;this.pitch=0;}}
    // Villagers own look-at in npc-life (same peopleLook). The player shares the split here.
    if(!this.root.userData.look&&(anim==='idle'||anim==='walk'||anim==='talk')){const L=peopleLook(this.yaw,this.pitch);target.headRY+=L.headRY;target.headRX+=L.headRX;target.torsoRY+=L.torsoRY;target.torsoRX+=L.torsoRX;}
    if(anim!=='ride_horse'&&!this.kind&&peopleOn(typeof location==='undefined'?'':location.search))this.applyPeople(target,anim,phase,speed,dt);
    if(this.idleTime>=8){const p=((this.idleTime-8)%12)/12;const u=Math.sin(Math.PI*smooth(p*5));if(p<.2){if(this.profile==='toddler'){target.bodyY-=.24*u;target.hLx-=1.2*u;target.hRx-=1.2*u;target.kLx+=1.4*u;target.kRx+=1.4*u;}else{target.sLx-=1.65*u;target.sRx-=1.65*u;target.torsoRX-=.12*u;}}else if(p<.45)target.headRY+=.45*Math.sin(p*28);}
    if(this.profile==='toddler'&&(anim==='walk'||anim==='run'||anim==='sprint')){target.torsoRZ+=.11*Math.sin(phase);target.sLz+=.20;target.sRz-=.20;target.bodyY+=.028*Math.abs(Math.sin(phase));}
    if(this.profile==='child'&&(anim==='run'||anim==='sprint')){target.bodyY+=.04*Math.abs(Math.sin(phase));target.torsoRZ+=.025*Math.cos(phase);}
    if(anim==='ride_horse'){target.torsoY+=.035*Math.sin(phase*2);target.torsoRX+=.05*Math.sin(phase);}
    let k=this.kind,p=0;
    if(k){p=this.elapsed/this.duration;if(p>=1){this.kind=null;k=null;}}
    if(!k&&this.workT>=0&&WORK.has(anim)){
      k=anim==='mine'||anim==='swing_pick'?'mine':anim==='harvest'||anim==='use_tool'?'harvest':'chop';p=.58*clamp(this.workT/this.workCycle,0,1);
    }else if(!k&&anim==='craft'&&this.craftT>=0){k='craft';p=.58*clamp((this.craftT%.6)/.6,0,1);}
    if(k){const s=actionSample(this.sample,p);const w=s.windup,h=s.strike;
      if(k==='chop'||k==='mine'||k==='hammer'||k==='craft'||k==='harvest'){
        target.sRx=-.65-1.75*w+.45*h;target.eRx=-.45-.55*h;target.sLx=-.55-1.25*w+.35*h;target.eLx=-.60-.25*h;target.torsoRX=(k==='craft'?.38:.10)-.17*w+.42*h;target.torsoRY=.13*w-.11*h;target.headRX=.12+.10*h;
      }else if(k==='eat'||k==='drink'||k==='pickup'){
        const u=Math.sin(Math.PI*clamp(p,0,1));target.sRx=-.3-1.4*u;target.eRx=-.2-1.6*u;target.sLx=-.4-.4*u;target.headRX=k==='drink'?-.18*u:.13*u;if(k==='pickup'){target.torsoRX=.5*u;target.kLx+=.5*u;target.kRx+=.5*u;}
      }else if(k==='lasso'||k==='net'){target.sRx=-.65-1.45*w+.7*h;target.sRz=-.25-.9*w;target.eRx=-.5-.55*w;target.torsoRY=-.35*w+.32*h;}
      else if(k==='capture'||k==='clap'){const clap=Math.sin(p*6*Math.PI)**2;target.sLx=target.sRx=-1.3;target.eLx=target.eRx=-1.1;target.sLz=.55-.42*clap;target.sRz=-.55+.42*clap;target.torsoRX=-.06*Math.sin(p*6*Math.PI);}
      else if(k==='mount'||k==='dismount'){const u=Math.sin(Math.PI*p);target.torsoRX+=.28*u;target.hLz+=.45*u;target.hRx-=.5*u;target.bodyY+=.12*u;}
    }
    const immediate=this.hit;this.hit=false;this.elapsed+=dt;
    return this.finishMotion(phase,speed,dt,immediate);
  }
  /** Idle breath / weight shift, gait arms, turn-in-place, talk gestures. Feet stay with Grounding. */
  private applyPeople(target:PoseVec,anim:string,phase:number,speed:number,dt:number):void {
    this.lifeT+=dt;
    const yaw=this.root.rotation.y;
    const turnRate=this.haveYaw&&dt>0?angleDelta(yaw,this.prevYawP)/dt:0;
    this.prevYawP=yaw;this.haveYaw=true;
    const scale=profileScale(this.profile);
    const seed=(this.root.userData.look as {seed?:number}|undefined)?.seed??0.4;
    let clip=anim;
    let sample;
    if(anim==='walk'||anim==='run'||anim==='sprint') sample=peopleGait(phase,speed,anim,scale);
    else if(anim==='talk'){const g=gestureAt(this.lifeT,seed);clip='talk:'+g;sample=peopleGesture(g,this.lifeT,seed);}
    else if(anim==='idle'||anim==='interact') sample=peopleIdle(this.lifeT,seed,scale);
    else return;
    if((anim==='idle'||anim==='talk')&&Math.abs(turnRate)>0.85&&speed<0.35){
      sample=addSamples(sample,peopleTurn(turnRate,scale));
      if(anim==='idle') clip='turn';
    }
    const blended=this.people.step(clip,dt,sample);
    target.torsoY=blended.breath;
    target.torsoRX+=blended.torsoRX;target.torsoRY+=blended.torsoRY;target.torsoRZ+=blended.torsoRZ;
    target.headRX+=blended.headRX;target.headRY+=blended.headRY;
    if(armsAreSet(clip)||armsAreSet(anim)){
      target.sLx=blended.sLx;target.sRx=blended.sRx;target.sLz=blended.sLz;target.sRz=blended.sRz;
      target.eLx=blended.eLx;target.eRx=blended.eRx;
    }else{
      target.sLz+=blended.sLz;target.sRz+=blended.sRz;
    }
  }
  private finishMotion(phase:number,speed:number,dt:number,immediate:boolean):boolean {
    const force=clamp(speed/6,0,1)*Math.sin(phase)*.09;this.hairV+=(force-this.hairAngle)*dt*40;this.hairV*=Math.exp(-dt*7);this.hairAngle+=this.hairV*dt;
    if(this.hair)this.hair.rotation.x=this.hairRest+this.hairAngle;
    this.bagAngle+=(force-this.bagAngle)*Math.min(1,dt*8);if(this.bag)this.bag.rotation.x=this.bagRest+this.bagAngle;
    return immediate;
  }
}
