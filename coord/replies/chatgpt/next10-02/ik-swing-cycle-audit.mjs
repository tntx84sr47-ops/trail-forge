// Source-extracted target logic only: translation-only fixture, no Three or game renderer.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
export function runAudit(src,loc){
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smoothBody=loc.split('export const smooth = (x:number) => ')[1].split('\n')[0];
const smooth=new Function('clamp','return x=>'+smoothBody.replace(/;$/,''))(clamp);
const footBody=loc.split('export function footAt(')[1].split('):FootSample {')[1].split('\n}')[0];
const footAt=new Function('out','phase','length','speed','crouch','PI','smooth',footBody);
const bind=(code)=>new Function('footAt','smooth','clamp','ground','return function(f,leg,phase,speed,anim){'+code.split('private prepare(')[1].split('):number {')[1].split('\n  private solve(')[0].trim().replace(/}$/, '').replace(/\b(?:knee|foot|parent|ground)!/g,m=>m.slice(0,-1))+'}')( (o,p,l,s,c)=>footAt(o,p,l,s,c,Math.PI,smooth),smooth,clamp,{heightAt:()=>0});
const old=bind(src),candidate=bind(src.replace('lastBeat:number; swingX','lastBeat:number; swingBeat:number; swingX').replace('lastBeat:-1,swingX','lastBeat:-1,swingBeat:-1,swingX').replace("      if(!f.wasSwing){f.swingX=f.planted?f.x:x;f.swingZ=f.planted?f.z:z;f.wasSwing=true;}","      if(!f.wasSwing||f.swingBeat!==beat){\n        // A hidden/low-rate rig can miss a whole stance. Never reuse an old cycle's anchor.\n        const valid=f.planted&&f.lastBeat===beat;\n        f.swingX=valid?f.x:this.world.x-this.forward.x*this.length*.5;\n        f.swingZ=valid?f.z:this.world.z-this.forward.z*this.length*.5;\n        f.wasSwing=true;f.swingBeat=beat;\n      }"));
const make=(x=0,z=0)=>{const vector=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});return this;},copy(v){return this.set(v.x,v.y,v.z)},sub(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z)}});const pos={x,y:.8,z};const leg={hip:{position:{x:0,y:.8,z:0},getWorldPosition(v){v.copy(pos)},parent:{worldToLocal(v){v.x-=pos.x;v.z-=pos.z;return v}}},knee:{position:{y:-.4}},foot:{position:{y:-.4}}};const ctx={world:vector(),local:vector(),forward:{x:0,z:1},moving:1,length:.6,j:{body:{scale:{y:1}}},root:{scale:{y:1}}};const f={sample:{},planted:false,wasSwing:false,x:0,z:0,lastBeat:-1,swingBeat:-1,swingX:0,swingZ:0,target:vector()};return{ctx,leg,pos,f}};
const apply=(fn,s,cycle,u)=>{fn.call(s.ctx,s.f,s.leg,(cycle+u)*2*Math.PI,3,'walk');return [s.f.x,s.f.z]};
const err=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
let stale=0,baselineErrors=0,max=0,newMax=0,normal=0,normalMax=0,skippedStance=0;
for(const len of [.38,.6,.9])for(const angle of [0,.7,1.57,2.4])for(const cycles of [1,2,5])for(const u of [.55,.65,.75,.85,.95])for(const prev of ['swing','stance']){
 const a=make(),b=make();for(const s of [a,b]){s.ctx.length=len;s.ctx.forward={x:Math.sin(angle),z:Math.cos(angle)};}
 apply(old,a,0,.1);apply(candidate,b,0,.1);
 if(prev==='swing'){apply(old,a,0,.6);apply(candidate,b,0,.6);}else skippedStance++;
 for(const s of [a,b]){s.pos.x=s.ctx.forward.x*cycles*len*2;s.pos.z=s.ctx.forward.z*cycles*len*2;}
 const p0=apply(old,a,cycles,u),p1=apply(candidate,b,cycles,u);
 const forward=len*(-.5+smooth((u-.5)*2)),goal=[b.pos.x+b.ctx.forward.x*forward,b.pos.z+b.ctx.forward.z*forward];
 const e0=err(p0,goal),e1=err(p1,goal);
 stale++;if(e0>.01)baselineErrors++;max=Math.max(max,e0);newMax=Math.max(newMax,e1);if(e1>1e-9)throw Error('reentry '+e1);
}
for(const len of [.38,.6,.9])for(const angle of [0,.7,1.57,2.4])for(const hz of [15,30,60,120]){
 const a=make(),b=make();for(const s of [a,b]){s.ctx.length=len;s.ctx.forward={x:Math.sin(angle),z:Math.cos(angle)};}
 const step=3/hz;
 for(let frame=0;frame<2*hz;frame++){const d=step*frame,cycle=d/(len*2);for(const s of [a,b]){s.pos.x=s.ctx.forward.x*d;s.pos.z=s.ctx.forward.z*d;}const p0=apply(old,a,Math.floor(cycle),cycle%1),p1=apply(candidate,b,Math.floor(cycle),cycle%1);const e=err(p0,p1);normal++;normalMax=Math.max(normalMax,e);if(e>1e-9)throw Error('normal parity '+e);}
}
return {stale,baselineErrors,max,newMax,skippedStance,normal,normalMax};
}
const root=process.argv[2]||'.';
const read=(p,sha)=>{const b=fs.readFileSync(root+'/'+p);if(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==sha)throw Error('source mismatch '+p);return b.toString()};
console.log(JSON.stringify(runAudit(read('client/src/actors/grounding.ts','395a1273ab01ad72fec72ba224dccb2edf714986'),read('client/src/actors/locomotion.ts','95a8fff50ad46d5d372f805d24d0f30ac4e8dc28')),null,2));
