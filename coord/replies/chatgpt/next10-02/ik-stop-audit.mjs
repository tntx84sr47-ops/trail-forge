// Replay from pinned checkout: node coord/replies/chatgpt/next10-02/ik-stop-audit.mjs [root]
// Actual extracted prepare/footAt only; translation fixtures, not Three or real movement.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
export const changes=[["wasSwing:boolean; target:THREE.Vector3","wasSwing:boolean; age:number; stopT:number; stopX:number; stopZ:number; stopLift:number; lastLift:number; target:THREE.Vector3"],["wasSwing:false,target:new THREE.Vector3()","wasSwing:false,age:Infinity,stopT:-1,stopX:0,stopZ:0,stopLift:0,lastLift:0,target:new THREE.Vector3()"],["    if(teleport){this.L.planted=this.R.planted=this.L.wasSwing=this.R.wasSwing=false;}","    if(teleport){this.L.planted=this.R.planted=this.L.wasSwing=this.R.wasSwing=false;}\n    this.L.age+=dt;this.R.age+=dt;\n    if(teleport||(!isGait(anim)&&anim!=='idle')){\n      this.L.age=this.R.age=Infinity;this.L.stopT=this.R.stopT=-1;\n    }"],["this.prepare(this.L,j.legL,phase,speed,anim),b=this.prepare(this.R,j.legR,phase+Math.PI,speed,anim)","this.prepare(this.L,j.legL,phase,speed,anim,dt),b=this.prepare(this.R,j.legR,phase+Math.PI,speed,anim,dt)"],["phase:number,speed:number,anim:string):number {\n    const knee=leg.knee!,ankle=leg.foot!;","phase:number,speed:number,anim:string,dt:number):number {\n    const knee=leg.knee!,ankle=leg.foot!;"],["    if(anim==='idle'||this.moving<.12){s.forward=0;s.lift=0;s.stance=true;f.planted=false;}\n    leg.hip.getWorldPosition(this.world);","    const settling=anim==='idle'||speed<=.20||this.moving<.12;\n    if(settling){s.forward=0;s.lift=0;s.stance=true;}\n    leg.hip.getWorldPosition(this.world);"],["    if(s.stance){\n      if(!f.planted","    if(settling){\n      // Blend only a recent displayed contact; never interpolate from a hidden or teleported rig.\n      if(f.stopT<0||f.age>.15){\n        const recent=f.age<=.15;\n        f.stopT=recent?0:.18;\n        f.stopX=recent?f.x:x;f.stopZ=recent?f.z:z;f.stopLift=recent?f.lastLift:0;\n      }\n      f.stopT=Math.min(.18,f.stopT+Math.max(0,dt));\n      const q=smooth(f.stopT/.18);\n      f.x=f.stopX+(x-f.stopX)*q;f.z=f.stopZ+(z-f.stopZ)*q;s.lift=f.stopLift*(1-q);\n      f.planted=f.wasSwing=false;\n    }else if(s.stance){\n      f.stopT=-1;\n      if(!f.planted"],["      // Lift from the actual last planted anchor, not an independently moving FK foot.","      f.stopT=-1;\n      // Lift from the actual last planted anchor, not an independently moving FK foot."],["    f.target.set(f.x,ground!.heightAt(f.x,f.z)+sole+s.lift,f.z);","    f.target.set(f.x,ground!.heightAt(f.x,f.z)+sole+s.lift,f.z);\n    f.lastLift=s.lift;f.age=0;"]];
export function audit(src,loc){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const smooth=new Function('clamp','return x=>'+loc.split('export const smooth = (x:number) => ')[1].split('\n')[0].replace(/;$/,''))(clamp);
 const raw=loc.split('export function footAt(')[1].split('):FootSample {')[1].split('\n}')[0];
 const footAt=new Function('out','phase','length','speed','crouch','PI','smooth',raw);
 const bind=code=>new Function('footAt','smooth','clamp','ground','return function(f,leg,phase,speed,anim,dt){'+code.split('private prepare(')[1].split('):number {')[1].split('\n  private solve(')[0].trim().replace(/}$/, '').replace(/\b(?:knee|foot|parent|ground)!/g,m=>m.slice(0,-1))+'}')((o,p,l,s,c)=>footAt(o,p,l,s,c,Math.PI,smooth),smooth,clamp,{heightAt:()=>0});
 let next=src;for(const [a,b] of changes){if(next.split(a).length!==2)throw Error('patch mismatch');next=next.replace(a,b);}
 const old=bind(src),fresh=bind(next);
 const make=()=>{const vec=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});return this},copy(v){return this.set(v.x,v.y,v.z)},sub(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z)}});const pos={x:0,y:.8,z:0};const leg={hip:{position:{x:0,y:.8,z:0},getWorldPosition(v){v.copy(pos)},parent:{worldToLocal(v){v.x-=pos.x;v.z-=pos.z;return v}}},knee:{position:{y:-.4}},foot:{position:{y:-.4}}};const ctx={world:vec(),local:vec(),forward:{x:0,z:1},moving:1,length:.6,j:{body:{scale:{y:1}}},root:{scale:{y:1}}};const f={sample:{},planted:false,wasSwing:false,x:0,z:0,lastBeat:-1,swingX:0,swingZ:0,target:vec(),age:Infinity,stopT:-1,stopX:0,stopZ:0,stopLift:0,lastLift:0};return {ctx,leg,pos,f}};
 const frame=(fn,s,phase,speed,anim,dt)=>{s.f.age+=dt;fn.call(s.ctx,s.f,s.leg,phase,speed,anim,dt);return [s.f.target.x,s.f.target.y,s.f.target.z]};
 const d=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 let cases=0,oldMax=0,newMax=0,oldFirstSum=0,newFirstSum=0,improved=0,settled=0,frames=0,resetCases=0,parity=0,slowCases=0;
 for(const len of [.32,.6,.9])for(const angle of [0,.9,2.1])for(const hz of [15,30,60,120])for(const stopU of [.1,.25,.45,.55,.65,.75,.85,.95])for(const stopMode of ['idle','walk']){
   const a=make(),b=make(),dt=1/hz;
   for(const s of [a,b]){s.ctx.length=len;s.ctx.forward={x:Math.sin(angle),z:Math.cos(angle)}}
   let p0,p1;
   for(let i=0;i<=48;i++){const u=stopU*i/48;for(const s of [a,b]){s.pos.x=s.ctx.forward.x*u*2*len;s.pos.z=s.ctx.forward.z*u*2*len;}p0=frame(old,a,u*2*Math.PI,3,'walk',dt);p1=frame(fresh,b,u*2*Math.PI,3,'walk',dt);check(d(p0,p1)<1e-10,'moving parity');parity++}
   const rest=[a.pos.x,0,a.pos.z];let first0,first1;
   for(let i=0;i<Math.ceil(.3*hz);i++){
     for(const s of [a,b]){s.f.planted=s.f.wasSwing=false;s.ctx.moving*=Math.max(0,1-dt*10)}
     const sp=stopMode==='idle'?0:.15,phase=stopU*2*Math.PI+(stopMode==='idle'?i*dt*1.6:0);
     const n0=frame(old,a,phase,sp,stopMode,dt),n1=frame(fresh,b,phase,sp,stopMode,dt);
     const e0=d(n0,p0),e1=d(n1,p1);if(i===0){first0=e0;first1=e1}
     oldMax=Math.max(oldMax,e0);newMax=Math.max(newMax,e1);frames++;
     check(n1.every(Number.isFinite),'finite');
     if(i>=Math.ceil(.18*hz)-1)check(d(n1,rest)<1e-9,'not settled');
     p0=n0;p1=n1;
   }
   if(stopMode==='idle'){oldFirstSum+=first0;newFirstSum+=first1;if(first1<first0-1e-9)improved++;cases++}else slowCases++;
   check(d(p1,rest)<1e-9,'last rest');settled++;
 }
 for(const gap of [.16,.5,2,Infinity])for(const phase of [0,.7,1.8,3.8,5.4]){
   const b=make();frame(fresh,b,phase,3,'walk',1/60);b.f.age=gap;b.pos.x=12;b.pos.z=-4;
   const p=frame(fresh,b,phase,0,'idle',1/60);check(d(p,[12,0,-4])<1e-9,'stale reset');resetCases++;
 }
 return {idleCases:cases,slowCases,settled,frames,steadyParity:parity,oldMax,newMax,oldFirstMean:oldFirstSum/cases,newFirstMean:newFirstSum/cases,improved,resetCases};
}
const root=process.argv[2]||'.';
const read=(p,sha)=>{const b=fs.readFileSync(root+'/'+p);if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==sha)throw Error('source mismatch '+p);return b.toString()};
console.log(JSON.stringify(audit(read('client/src/actors/grounding.ts','395a1273ab01ad72fec72ba224dccb2edf714986'),read('client/src/actors/locomotion.ts','95a8fff50ad46d5d372f805d24d0f30ac4e8dc28')),null,2));
