// Read-only exact owner idle implementation, mechanically stripped TS annotations.
import {createRequire} from 'node:module';
import {HERO_NARRATIVE_CLIPS as B} from './hero-narrative-performance.mjs';
import {sampleMovingPose as sample} from './hero-narrative-continuity.mjs';
import * as map from './hero-narrative-web-map.mjs';
const THREE=createRequire(new URL('../../client/package.json',import.meta.url))('three');
if(THREE.REVISION!=='187')throw Error('expected r187');
/** Lab-only low-amplitude idle posture. No root/leg/IK authority.
 * All angles are local radians; contacts and actions are hard exclusions. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
function makeIdleState(){return {time:0,dwell:0,gate:0};}
function idleStep(state,dt,anim,speed,contact,breath=0){
 dt=clamp(Number.isFinite(dt)?dt:0,0,.1);
 const eligible=anim==='idle'&&Number.isFinite(speed)&&Math.abs(speed)<.06&&!contact;
 if(!eligible){state.dwell=0;state.gate=0;return {eligible:false,rows:[[0,0,0],[0,0,0],[0,0,0],[0,0,0]],shift:0,gate:0};}
 state.time+=dt;state.dwell+=dt;
 state.gate+=(smooth((state.dwell-.35)/1.25)-state.gate)*(1-Math.exp(-dt*5));
 const t=state.time,g=state.gate,b=clamp(Number.isFinite(breath)?breath:0);
 // Incommensurate slow cycles prevent an obvious metronomic sway.
 const shift=(.68*Math.sin(t*.43)+.32*Math.sin(t*.197+.6))*g;
 const twist=Math.sin(t*.31+.4)*g,look=Math.sin(t*.57+.7)*g;
 const lift=b*g;
 return {eligible:true,shift,gate:g,rows:[
  [.006*Math.sin(t*.53)*g+.004*lift,.011*twist,.016*shift],
  [-.004*Math.sin(t*.53)*g,.015*look-.007*twist,-.010*shift],
  [.009*shift-.003*lift,.004*twist,.006*shift-.004*lift],
  [-.009*shift-.003*lift,-.004*twist,.006*shift+.004*lift]
 ]};
}

/** This layer owns only its temporary quaternion offsets. Restore before
 * any animation update; keep the sampled rows for frozen A/B. */
class HeroIdleOverlay{
 state=makeIdleState();
 sample=idleStep(this.state,0,'idle',0,false);
 objects;
 baseline;
 euler=new THREE.Euler();
 delta=new THREE.Quaternion();
 applied=false;
 constructor(torso,head,left,right){
  this.objects=[torso,head,left,right];this.baseline=this.objects.map(()=>new THREE.Quaternion());
 }
 restore(){if(!this.applied)return;for(let i=0;i<this.objects.length;i++)this.objects[i].quaternion.copy(this.baseline[i]);this.applied=false;}
 reset(){this.restore();this.state=makeIdleState();this.sample=idleStep(this.state,0,'idle',0,false);}
 setVisible(on){
  this.restore();if(!on||!this.sample.eligible||this.sample.gate===0)return;
  for(let i=0;i<this.objects.length;i++){
   const o=this.objects[i],v=this.sample.rows[i];this.baseline[i].copy(o.quaternion);
   this.euler.set(v[0],v[1],v[2],'XYZ');this.delta.setFromEuler(this.euler);o.quaternion.multiply(this.delta);
  }
  this.applied=true;
 }
 update(dt,anim,speed,contact,breath,on){
  this.restore();this.sample=idleStep(this.state,dt,anim,speed,contact,breath);this.setVisible(on);
 }
 metrics(){return this.sample;}
}

function audit(T,Idle,sample,map,B){
 const angle=(a,b)=>4*Math.asin(Math.min(1,Math.min(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...a.map((v,i)=>v+b[i])))/2))*180/Math.PI;
 let cases=0,wrong=0,checks=0,maxWrong=0,maxCorrect=0;
 for(const beat of Object.keys(B))for(const dwell of [1,2,4,8,12])for(const u of [.15,.35,.5,.7,.9]){
  for(const reversed of [false,true]){
   const torso=new T.Group(),anchors=Object.fromEntries(["head","shoulderPositiveX","shoulderNegativeX","elbowPositiveX","elbowNegativeX"].map(k=>[k,new T.Group()]));
   anchors.head.rotation.y=.08;anchors.shoulderPositiveX.rotation.z=-.08;anchors.shoulderNegativeX.rotation.z=.08;anchors.elbowPositiveX.rotation.x=anchors.elbowNegativeX.rotation.x=-.15;
   const all={torso,...anchors},capture=group=>Object.fromEntries(Object.entries(group).map(([k,o])=>[k,o.quaternion.toArray()])),restore=(group,q)=>{for(const [k,v] of Object.entries(q))group[k].quaternion.fromArray(v)};
   const baseline=capture(all),idle=new Idle(torso,anchors.head,anchors.shoulderNegativeX,anchors.shoulderPositiveX);
   for(let i=0;i<Math.round(dwell*60);i++)idle.update(1/60,"idle",0,false,.35,true);
   if(!idle.metrics().eligible||idle.metrics().gate<=0)throw Error("idle fixture");
   const narrativeBaseline=capture(anchors),pose=map.mapNarrativePose(sample(beat,u*B[beat].duration),narrativeBaseline,map.identityReviewBasis());restore(anchors,pose.rotations);
   if(reversed){idle.restore();restore(anchors,narrativeBaseline)}else{restore(anchors,narrativeBaseline);idle.restore()}
   const result=capture(all);let err=0;for(const k of Object.keys(all)){err=Math.max(err,angle(result[k],baseline[k]));checks++;}
   if(reversed){cases++;if(err>1e-5)wrong++;maxWrong=Math.max(maxWrong,err)}else{if(err>1e-8)throw Error("reverse ownership restore failed");maxCorrect=Math.max(maxCorrect,err)}
  }
 }
 return {cases,wrong,checks,maxWrongDeg:maxWrong,maxCorrectDeg:maxCorrect};
}
console.log(JSON.stringify(audit(THREE,HeroIdleOverlay,sample,map,B),null,2));
