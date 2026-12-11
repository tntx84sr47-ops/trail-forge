// Replay: node coord/replies/chatgpt/next10-02/ik-lateral-audit.mjs [repo root]
// Exact source solver; forward kinematics analytic, not a Three.js scene or device test.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
const root=process.argv[2]||'.';
const read=(path,sha)=>{const b=fs.readFileSync(root+'/'+path);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);return b.toString();};
const source=read('client/src/actors/locomotion.ts','95a8fff50ad46d5d372f805d24d0f30ac4e8dc28');
const ground=read('client/src/actors/grounding.ts','395a1273ab01ad72fec72ba224dccb2edf714986');
assert.ok(ground.includes('Math.atan2(this.local.x,Math.hypot(down,this.local.z))'));
assert.ok(ground.includes('leg.hip.rotation.set(ik.hip,0,roll)'));
const {solveLegInto:solve}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
const rx=([x,y,z],a)=>[x,y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];
const rz=([x,y,z],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z];
const rows=[];
for(const [name,u,l] of [['adult',.4,.4],['Jacqueline',.46,.32],['Adam',.36,.30]]){
 let count=0,excluded=0,oldMax=0,newMax=0,oldSum=0,oldBad=0,neutral=0;
 for(const x of [-.14,-.10,-.05,0,.05,.10,.14])for(const down of [.42,.48,.54,.60,.66,.72])for(const z of [-.24,-.16,-.08,0,.08,.16,.24]){
  const out=solve({},z,Math.hypot(down,x),u,l);
  if(out.clamped||Math.abs(Math.atan2(x,down))>.45){excluded++;continue;}
  const lower=rx([0,-l,0],out.knee), v=[0,-u+lower[1],lower[2]];
  const old=rx(rz(v,Math.atan2(x,Math.hypot(down,z))),out.hip);
  const candidate=rz(rx(v,out.hip),Math.atan2(x,down));
  const err=p=>Math.hypot(p[0]-x,p[1]+down,p[2]-z);
  const e0=err(old),e1=err(candidate);
  count++;oldSum+=e0;oldMax=Math.max(oldMax,e0);newMax=Math.max(newMax,e1);if(e0>.01)oldBad++;
  assert.ok(e1<1e-10);if(x===0){neutral++;assert.ok(e0<1e-10);}
 }
 rows.push({name,count,excluded,neutral,oldBad,oldMeanMm:oldSum/count*1000,oldMaxMm:oldMax*1000,newMaxMm:newMax*1000});
}
console.log(JSON.stringify(rows,null,2));
