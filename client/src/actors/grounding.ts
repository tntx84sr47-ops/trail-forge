import * as THREE from 'three';
import {advancePhase,angleDelta,buildGroundHeight,clamp,footAt,smooth,solveLegInto,stepLength,type FootSample,type IKResult} from './locomotion';
import type {RigJoints,PoseVec} from './pose';
import {groundFix} from '../render/mesh-ground';
/** W17: the drawn ground mesh (createTerrain registers it) so feet plant on the triangles the player sees. */
let drawnTerrain:THREE.Mesh|null=null;
export function setDrawnTerrain(m:THREE.Mesh|null):void{drawnTerrain=m;}
export interface GroundContext {
  heightAt(x:number,z:number):number;
  focus?:{x:number;z:number};
  interest?(x:number,z:number):{x:number;y:number;z:number}|undefined;
}
let ground:GroundContext|undefined;
export function setAnimationGround(next:GroundContext|undefined):void {ground=next;}
export function animationGround():GroundContext|undefined{return ground;}
const MOVING=new Set(['walk','run','sprint','carry','crouch']);
export function isGait(a:string):boolean{return MOVING.has(a);}
interface FootState {sample:FootSample;ik:IKResult; planted:boolean; x:number;z:number; lastBeat:number; swingBeat:number; swingX:number;swingZ:number;wasSwing:boolean; age:number; stopT:number; stopX:number; stopZ:number; stopLift:number; lastLift:number; target:THREE.Vector3}
function footState():FootState{return {sample:{forward:0,lift:0,stance:false},ik:{hip:0,knee:0,foot:0,reach:0,clamped:false},planted:false,x:0,z:0,lastBeat:-1,swingBeat:-1,swingX:0,swingZ:0,wasSwing:false,age:Infinity,stopT:-1,stopX:0,stopZ:0,stopLift:0,lastLift:0,target:new THREE.Vector3()};}
/** A driver for existing hierarchical Poser rigs; does not allocate vectors per frame. */
export class Grounding {
  private readonly j:RigJoints;private readonly root:THREE.Object3D;
  private readonly L=footState();private readonly R=footState();
  private readonly world=new THREE.Vector3();private readonly local=new THREE.Vector3();
  private readonly forward=new THREE.Vector3();
  private readonly hipEuler=new THREE.Euler(0,0,0,'ZXY');
  private readonly previous=new THREE.Vector3();private have=false;
  private prevYaw=0;private speed0=0;private dx=0;private dz=0;private length=.55;private moving=0;
  private accel=0;private turn=0;private jumpT=0;private landT=1;private previousAnim='idle';
  private pelvis=0;
  constructor(j:RigJoints,root:THREE.Object3D){this.j=j;this.root=root;}
  private legLength():number {return Math.abs(this.j.legL.knee?.position.y??.4)+Math.abs(this.j.legL.foot?.position.y??.4);}
  advance(phase:number,dt:number,speed:number,anim:string):number {
    const p=this.root.position;const yaw=this.root.rotation.y;
    const dx=this.have?p.x-this.previous.x:0,dz=this.have?p.z-this.previous.z:0;
    const dist=Math.hypot(dx,dz);const teleport=dist>Math.max(1,dt*16);this.previous.copy(p);
    if(teleport){this.L.planted=this.R.planted=this.L.wasSwing=this.R.wasSwing=false;}
    this.L.age+=dt;this.R.age+=dt;
    if(teleport||(!isGait(anim)&&anim!=='idle')){
      this.L.age=this.R.age=Infinity;this.L.stopT=this.R.stopT=-1;
    }
    this.accel+=(clamp((speed-this.speed0)/Math.max(dt,.001),-8,8)-this.accel)*Math.min(1,dt*8);
    this.turn+=(clamp(angleDelta(yaw,this.prevYaw)/Math.max(dt,.001),-4,4)-this.turn)*Math.min(1,dt*8);
    this.speed0=speed;this.prevYaw=yaw;this.have=true;
    this.dx=teleport?0:dx;this.dz=teleport?0:dz;
    if(anim==='jump'&&this.previousAnim!=='jump')this.jumpT=0;
    if((this.previousAnim==='fall'||this.previousAnim==='jump')&&anim!=='fall'&&anim!=='jump')this.landT=0;
    this.previousAnim=anim;this.jumpT+=dt;this.landT+=dt;
    const active=isGait(anim)&&speed>.20&&dist<Math.max(1,dt*16);
    this.moving+=(Number(active)-this.moving)*Math.min(1,dt*10);
    const leg=this.legLength()*Math.abs(this.j.body.scale.y*this.root.scale.y);
    this.length=stepLength(speed,leg,anim==='crouch');
    if(!active){this.L.planted=this.R.planted=this.L.wasSwing=this.R.wasSwing=false;return phase;}
    return advancePhase(phase,dist,this.length);
  }
  /** Override only gait/jump targets, retain the legacy work and interaction poses. */
  targets(t:PoseVec,phase:number,speed:number,anim:string):void {
    if(isGait(anim)){
      const blend=this.moving, s=Math.sin(phase),c=Math.cos(phase),run=smooth((speed-1.8)/4);
      const arm=(.40+.55*run)*blend;
      t.sLx=-s*arm;t.sRx=s*arm;t.eLx=t.eRx=-.22-.65*run;
      if(anim==='carry'){t.sLx=t.sRx=-1;t.eLx=t.eRx=-1.1;}
      if(anim==='crouch'){t.sLx=t.sRx=-.5;t.eLx=t.eRx=-.5;}
      t.torsoRX=(.04+.21*run)*blend+this.accel*.013+(anim==='crouch'?.28:0);
      t.torsoRZ=-this.turn*.045+s*.026*blend;t.torsoRY=s*.06*blend;
      t.bodyY=(anim==='crouch'?-.22:0)-(.035+.025*Math.abs(c))*blend;
      t.hLx=-s*.45*blend;t.hRx=s*.45*blend;t.kLx=.25+Math.max(0,s)*.45*blend;t.kRx=.25+Math.max(0,-s)*.45*blend;
    }else if(anim==='jump'||anim==='fall'){
      const launch=smooth(this.jumpT/.11);t.bodyY=-.14*(1-launch);t.torsoRX=.1+.14*(1-launch);
      t.hLx=-.55*launch;t.hRx=-.30*launch;t.kLx=.85*launch;t.kRx=.60*launch;
      t.sLx=t.sRx=-.6-.35*launch;t.eLx=t.eRx=-.4;
    }
    if(this.landT<.25&&anim!=='jump'&&anim!=='fall'&&anim!=='swim'&&anim!=='ride_horse'){
      const k=Math.sin(Math.PI*clamp(this.landT/.25,0,1));t.bodyY-=.12*k;t.kLx+=.35*k;t.kRx+=.35*k;t.torsoRX+=.12*k;
    }
  }
  /** IK after FK. World contact anchors, actual ground height, reach clamp. */
  apply(phase:number,speed:number,anim:string,dt:number,stiffLeft=false):void {
    if(!ground||!isGait(anim)&&anim!=='idle'||this.j.body.parent===null)return;
    const j=this.j; if(!j.legL.knee||!j.legL.foot||!j.legR.knee||!j.legR.foot)return;
    // Root local +Z is forward; use actual world transform so scaled rigs work.
    this.root.updateWorldMatrix(true,true);
    this.forward.set(0,0,1).transformDirection(this.root.matrixWorld);
    // Strafe uses world displacement, not a fictitious forward speed.
    const d=Math.hypot(this.dx,this.dz);
    if(d>.0001){this.forward.set(this.dx/d,0,this.dz/d);}
    const a=this.prepare(this.L,j.legL,phase,speed,anim,dt),b=this.prepare(this.R,j.legR,phase+Math.PI,speed,anim,dt);
    // prepare() returns a body-local deficit; body.position is parent-local.
    // Root scaling cancels because the translation and limb share that parent.
    const want=clamp(Math.max(a,b)*Math.abs(j.body.scale.y),0,.23);
    this.pelvis+=(want-this.pelvis)*Math.min(1,dt*14);
    j.body.position.y-=this.pelvis;
    j.body.updateWorldMatrix(true,true);
    if(!stiffLeft)this.solve(this.L,j.legL);this.solve(this.R,j.legR);
  }
  private prepare(f:FootState,leg:RigJoints['legL'],phase:number,speed:number,anim:string,dt:number):number {
    const knee=leg.knee!,ankle=leg.foot!;
    const s=footAt(f.sample,phase,this.length,speed,anim==='crouch');
    const settling=anim==='idle'||speed<=.20||this.moving<.12;
    if(settling){s.forward=0;s.lift=0;s.stance=true;}
    leg.hip.getWorldPosition(this.world);
    const x=this.world.x+this.forward.x*s.forward,z=this.world.z+this.forward.z*s.forward;
    const beat=Math.floor(phase/(2*Math.PI));
    if(settling){
      // Blend only a recent displayed contact; never interpolate from a hidden or teleported rig.
      if(f.stopT<0||f.age>.15){
        const recent=f.age<=.15;
        f.stopT=recent?0:.18;
        f.stopX=recent?f.x:x;f.stopZ=recent?f.z:z;f.stopLift=recent?f.lastLift:0;
      }
      f.stopT=Math.min(.18,f.stopT+Math.max(0,dt));
      const q=smooth(f.stopT/.18);
      f.x=f.stopX+(x-f.stopX)*q;f.z=f.stopZ+(z-f.stopZ)*q;s.lift=f.stopLift*(1-q);
      f.planted=f.wasSwing=false;
    }else if(s.stance){
      f.stopT=-1;
      if(!f.planted||f.lastBeat!==beat){f.x=x;f.z=z;f.planted=true;f.lastBeat=beat;}
      f.wasSwing=false;
    }else{
      f.stopT=-1;
      // Lift from the actual last planted anchor, not an independently moving FK foot.
      const u=((phase/(2*Math.PI))%1+1)%1,q=smooth((u-.5)*2);
      if(!f.wasSwing||f.swingBeat!==beat){
        const valid=f.planted&&f.lastBeat===beat;
        f.swingX=valid?f.x:this.world.x-this.forward.x*this.length*.5;
        f.swingZ=valid?f.z:this.world.z-this.forward.z*this.length*.5;
        f.wasSwing=true;f.swingBeat=beat;
      }
      f.planted=false;const endX=this.world.x+this.forward.x*this.length*.5,endZ=this.world.z+this.forward.z*this.length*.5;
      f.x=f.swingX+(endX-f.swingX)*q;f.z=f.swingZ+(endZ-f.swingZ)*q;
    }
    // Prevent stale anchors after teleports or very sharp turns.
    if(Math.hypot(f.x-this.world.x,f.z-this.world.z)>this.length*.85+.15){f.x=x;f.z=z;}
    // Adult shoe ankle is near sole; stylized rigs use ankle at .1 above root.
    const rest=leg.hip.position.y+knee.position.y+ankle.position.y;
    const sole=clamp(rest,0,.14)*Math.abs(this.j.body.scale.y*this.root.scale.y);
    f.target.set(f.x,ground!.heightAt(f.x,f.z)+sole+s.lift,f.z);
    f.lastLift=s.lift;f.age=0;
    this.local.copy(f.target);leg.hip.parent!.worldToLocal(this.local);this.local.sub(leg.hip.position);
    const max=Math.abs(knee.position.y)+Math.abs(ankle.position.y)-.018;
    const horizontal=Math.hypot(this.local.x,this.local.z);
    return Math.max(0,-this.local.y-Math.sqrt(Math.max(.01,max*max-horizontal*horizontal)));
  }
  private solve(f:FootState,leg:RigJoints['legL']):void {
    this.local.copy(f.target);leg.hip.parent!.worldToLocal(this.local);this.local.sub(leg.hip.position);
    const down=Math.max(.015,-this.local.y);
    const roll=clamp(Math.atan2(this.local.x,down),-.45,.45);
    const ik=solveLegInto(f.ik,this.local.z,Math.hypot(down,this.local.x),Math.abs(leg.knee!.position.y),Math.abs(leg.foot!.position.y));
    leg.hip.quaternion.setFromEuler(this.hipEuler.set(ik.hip,0,roll,'ZXY'));leg.knee!.rotation.x=ik.knee;leg.foot!.rotation.x=ik.foot;
  }
}
/** Uses the existing game terrain and simple visual foundation/stair dimensions.
 * No simulation collision changes. Stairs are a display proxy, not physics. */
export interface GroundGame {
  heightAt(x:number,z:number):number;
  state:{player:{position:{x:number;z:number}};companion?:{x:number;y:number;z:number};animals?:readonly {x:number;y:number;z:number}[];resources?:readonly {x:number;y:number;z:number;hp:number}[];builds:readonly {id:string;x:number;y:number;z:number;rot:number;native?:boolean}[]};
}
export function gameGround(game:GroundGame):GroundContext {
  return {get focus(){return game.state.player.position;},interest(x,z){
    let best=64;let target:{x:number;y:number;z:number}|undefined;const c=game.state.companion;
    if(c){const d=(c.x-x)**2+(c.z-z)**2;if(d>.5&&d<best){best=d;target=c;}}
    for(const a of game.state.animals??[]){const d=(a.x-x)**2+(a.z-z)**2;if(d>.5&&d<best){best=d;target=a;}}
    for(const a of game.state.resources??[]){if(a.hp<=0)continue;const d=(a.x-x)**2+(a.z-z)**2;if(d>.5&&d<best){best=d;target=a;}}return target;
  },heightAt(x,z){
    let y=game.heightAt(x,z);
    y+=groundFix(drawnTerrain,game.heightAt,x,z);// W17: feet on the DRAWN ground (v1 grid; 0 for the v2 graded mesh)
    for(const b of game.state.builds){
      if(b.native||(b.id!=='foundation'&&b.id!=='stairs'))continue;
      const dx=x-b.x,dz=z-b.z;if(Math.abs(dx)>1.5||Math.abs(dz)>1.5)continue;
      const c=Math.cos(b.rot),s=Math.sin(b.rot),lx=c*dx-s*dz,lz=s*dx+c*dz;
      if(Math.abs(lx)>1||Math.abs(lz)>1)continue;
      y=Math.max(y,b.y+buildGroundHeight(b.id,lz));
    }
    return y;
  }};
}
