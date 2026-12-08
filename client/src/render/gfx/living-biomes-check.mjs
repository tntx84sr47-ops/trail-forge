/** CPU-only smoke: node client/src/render/gfx/living-biomes-check.mjs */
import assert from 'node:assert/strict';
import {HABITATS,LIMITS,habitatPatch} from './habitat-art-data.mjs';
import {springStep,secondaryTargets} from './secondary-motion-data.mjs';
let count=0;const check=(v,m)=>{assert.ok(v,m);count++;};
for(const region of Object.keys(HABITATS))for(const quality of Object.keys(LIMITS)){
 const sample=(x,z)=>({y:z*.1,waterY:region==='lake'||region==='lighthouse'?0:undefined,slope:.1,blocked:Math.abs(x)<1&&z>0});
 const input={seed:5,cx:0,cz:0,region,quality,sample};
 const a=habitatPatch(input),b=habitatPatch(input);
 check(JSON.stringify(a)===JSON.stringify(b),'stable '+region+quality);
 check(a.length<=LIMITS[quality],'cap');
 check(new Set(a.map(p=>p.id)).size===a.length,'unique');
 for(const p of a){const s=sample(p.x,p.z);check(!s.blocked,'mask');check((s.waterY??-100)-s.y<=.55,'depth');check(Number.isFinite(p.y),'height');if(p.kind==='lilypad')check(Math.abs(p.y-(s.waterY??0)-.015)<1e-8,'float');}
}
for(const f of [.1,.7,1.5,3,8,12])for(const t of [-.5,0,.5]){
 let x=0,v=0;
 for(let i=0;i<120;i++){const prev=x;[x,v]=springStep(x,v,t,f,1/60);check(Number.isFinite(x)&&Number.isFinite(v),'finite');check(Math.abs(x-t)<=Math.abs(prev-t)+1e-10,'monotone');}
 const p=springStep(0,0,t,f,.1);let q=[0,0];for(let i=0;i<6;i++)q=springStep(q[0],q[1],t,f,.1/6);
 check(Math.abs(p[0]-q[0])<1e-12&&Math.abs(p[1]-q[1])<1e-12,'time partition');
}
for(let s=0;s<13;s++)for(const a of [-8,0,8])for(const t of [-1,0,1])check(Object.values(secondaryTargets(s,a,t,1,3)).every(n=>Number.isFinite(n)&&Math.abs(n)<=.38),'target bounds');
console.log('living biomes:',count,'assertions passed');
