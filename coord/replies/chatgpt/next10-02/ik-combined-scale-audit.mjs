// Review-only: exact source transformation + analytic pelvis unit test, not Three or rendered evidence.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
export const changes=[["wasSwing:boolean; target:THREE.Vector3","wasSwing:boolean; age:number; stopT:number; stopX:number; stopZ:number; stopLift:number; lastLift:number; target:THREE.Vector3"],["wasSwing:false,target:new THREE.Vector3()","wasSwing:false,age:Infinity,stopT:-1,stopX:0,stopZ:0,stopLift:0,lastLift:0,target:new THREE.Vector3()"],["    if(teleport){this.L.planted=this.R.planted=this.L.wasSwing=this.R.wasSwing=false;}","    if(teleport){this.L.planted=this.R.planted=this.L.wasSwing=this.R.wasSwing=false;}\n    this.L.age+=dt;this.R.age+=dt;\n    if(teleport||(!isGait(anim)&&anim!=='idle')){\n      this.L.age=this.R.age=Infinity;this.L.stopT=this.R.stopT=-1;\n    }"],["this.prepare(this.L,j.legL,phase,speed,anim),b=this.prepare(this.R,j.legR,phase+Math.PI,speed,anim)","this.prepare(this.L,j.legL,phase,speed,anim,dt),b=this.prepare(this.R,j.legR,phase+Math.PI,speed,anim,dt)"],["phase:number,speed:number,anim:string):number {\n    const knee=leg.knee!,ankle=leg.foot!;","phase:number,speed:number,anim:string,dt:number):number {\n    const knee=leg.knee!,ankle=leg.foot!;"],["    if(anim==='idle'||this.moving<.12){s.forward=0;s.lift=0;s.stance=true;f.planted=false;}\n    leg.hip.getWorldPosition(this.world);","    const settling=anim==='idle'||speed<=.20||this.moving<.12;\n    if(settling){s.forward=0;s.lift=0;s.stance=true;}\n    leg.hip.getWorldPosition(this.world);"],["    if(s.stance){\n      if(!f.planted","    if(settling){\n      // Blend only a recent displayed contact; never interpolate from a hidden or teleported rig.\n      if(f.stopT<0||f.age>.15){\n        const recent=f.age<=.15;\n        f.stopT=recent?0:.18;\n        f.stopX=recent?f.x:x;f.stopZ=recent?f.z:z;f.stopLift=recent?f.lastLift:0;\n      }\n      f.stopT=Math.min(.18,f.stopT+Math.max(0,dt));\n      const q=smooth(f.stopT/.18);\n      f.x=f.stopX+(x-f.stopX)*q;f.z=f.stopZ+(z-f.stopZ)*q;s.lift=f.stopLift*(1-q);\n      f.planted=f.wasSwing=false;\n    }else if(s.stance){\n      f.stopT=-1;\n      if(!f.planted"],["      // Lift from the actual last planted anchor, not an independently moving FK foot.","      f.stopT=-1;\n      // Lift from the actual last planted anchor, not an independently moving FK foot."],["    f.target.set(f.x,ground!.heightAt(f.x,f.z)+sole+s.lift,f.z);","    f.target.set(f.x,ground!.heightAt(f.x,f.z)+sole+s.lift,f.z);\n    f.lastLift=s.lift;f.age=0;"],["lastBeat:number; swingX","lastBeat:number; swingBeat:number; swingX"],["lastBeat:-1,swingX","lastBeat:-1,swingBeat:-1,swingX"],["      if(!f.wasSwing){f.swingX=f.planted?f.x:x;f.swingZ=f.planted?f.z:z;f.wasSwing=true;}","      if(!f.wasSwing||f.swingBeat!==beat){\n        const valid=f.planted&&f.lastBeat===beat;\n        f.swingX=valid?f.x:this.world.x-this.forward.x*this.length*.5;\n        f.swingZ=valid?f.z:this.world.z-this.forward.z*this.length*.5;\n        f.wasSwing=true;f.swingBeat=beat;\n      }"],["  private readonly forward=new THREE.Vector3();","  private readonly forward=new THREE.Vector3();\n  private readonly hipEuler=new THREE.Euler(0,0,0,'ZXY');"],["Math.atan2(this.local.x,Math.hypot(down,this.local.z))","Math.atan2(this.local.x,down)"],["leg.hip.rotation.set(ik.hip,0,roll);","leg.hip.quaternion.setFromEuler(this.hipEuler.set(ik.hip,0,roll,'ZXY'));"],["    const want=clamp(Math.max(a,b),0,.23);","    // prepare() returns a body-local deficit; body.position is parent-local.\n    // Root scaling cancels because the translation and limb share that parent.\n    const want=clamp(Math.max(a,b)*Math.abs(j.body.scale.y),0,.23);"]];
export function audit(src){
 let next=src;for(const [a,b] of changes){if(next.split(a).length!==2)throw Error('source mismatch '+a);next=next.replace(a,b)}
 let rev=next;for(const [a,b] of changes.slice().reverse())rev=rev.replace(b,a);if(rev!==src)throw Error('reverse');
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const want=code=>new Function('a','b','j','clamp','return '+code.match(/const want=(.*);/)[1]);
 const deficit=new Function('local','max','const horizontal=Math.hypot(local.x,local.z);return '+src.match(/return (Math.max\(0,-this.local.y-Math.sqrt.*\));/)[1].replaceAll('this.local','local'));
 const old=want(src),fresh=want(next);
 let cases=0,eligible=0,capped=0,oldMax=0,newMax=0,oldSum=0,newSum=0,unit=0,under=0,over=0,oldBad=0,unreachable=0;
 const rows=[];
 for(const [name,u,l,syList,rootList] of [['adult',.4,.4,[.8835,.93,1,1.0165,1.07],[1]],['Jacqueline',.46,.32,[1],[1]],['Adam',.36,.30,[1],[.78]],['scale stress',.4,.4,[.65,.8,1.2,1.35],[.6,1,1.4]]]){
  let count=0,max0=0,max1=0,bad=0;
  for(const sy of syList)for(const rs of rootList)for(const x of [0,.06,.12,.18])for(const z of [0,.1,.2,.3])for(const depth of [0,.015,.04,.08,.12,.18,.24,.3]){
   const max=u+l-.018,hor=Math.hypot(x,z),limit=Math.sqrt(Math.max(.01,max*max-hor*hor));
   if(hor>=max){unreachable++;continue;}
   const local={x,y:-(limit+depth),z},a=deficit(local,max),b=a*.7,j={body:{scale:{y:sy}}};
   const v0=old(a,b,j,clamp),v1=fresh(a,b,j,clamp),goal=Math.min(.23,a*sy),e0=Math.abs(v0-goal)*rs,e1=Math.abs(v1-goal)*rs;
   cases++;count++;max0=Math.max(max0,e0);max1=Math.max(max1,e1);oldMax=Math.max(oldMax,e0);newMax=Math.max(newMax,e1);oldSum+=e0;newSum+=e1;
   if(e0>.001){bad++;oldBad++;}if(v0<goal-1e-9)under++;if(v0>goal+1e-9)over++;
   if(sy===1){unit++;if(e0>1e-12)throw Error('unit scale parity');}
   if(a*sy<=.23){eligible++;if(Math.abs((a-v1/sy)*rs*sy)>1e-10)throw Error('uncapped deficit');}else{capped++;if(v1!==.23)throw Error('cap');}
   if(e1>1e-12)throw Error('candidate target');
  }rows.push({name,count,baselineOver1mm:bad,oldMaxMm:max0*1000,newMaxMm:max1*1000});
 }
 return {cases,eligible,capped,unit,under,over,oldBad,oldMaxMm:oldMax*1000,newMaxMm:newMax*1000,oldMeanMm:oldSum/cases*1000,unreachable,rows};
}
const b=fs.readFileSync((process.argv[2]||'.')+'/client/src/actors/grounding.ts');
if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!=='395a1273ab01ad72fec72ba224dccb2edf714986')throw Error('wrong source');
console.log(JSON.stringify(audit(b.toString()),null,2));
