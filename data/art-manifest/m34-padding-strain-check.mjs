/** node data/art-manifest/m34-padding-strain-check.mjs <hero.gltf> [report.json] */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {buildEquipment} from './m36-portable-equipment.mjs';
import {auditPaddingStrain,triangleStrain,wrinkleResponse} from './m34-padding-strain.mjs';
const [input,output]=process.argv.slice(2);if(!input)throw Error('provide hero glTF');
const base=JSON.parse(readFileSync(input,'utf8')),results=[];let count=0;
const ck=(v,m)=>{assert.ok(v,m);count++};
const rest=[[0,0,0],[1,0,0],[0,1,0]];
for(const [posed,min,max] of [[[[2,2,2],[2,3,2],[1,2,2]],1,1],[[[0,0,0],[2,0,0],[0,.5,0]],.5,2]]){const a=triangleStrain(rest,posed);ck(Math.abs(a.min-min)<1e-9&&Math.abs(a.max-max)<1e-9,'analytic stretch');}
for(const lod of ['mid','near']){
 const eq=buildEquipment(base,'lamellar',lod,'core-fit'),a=auditPaddingStrain(eq.doc,17);results.push({lod,...a});
 for(const clip of a.reports){ck(clip.total===17*a.triangles,'sample coverage');for(const f of clip.responseFrames){ck(f.minGain>=.92-1e-9&&f.maxGain<=1.14+1e-9,'bound');ck(f.meanGain>=f.minGain&&f.meanGain<=f.maxGain,'mean');}ck(clip.responseFrames.reduce((s,f)=>s+f.fitFlags,0)===clip.severe,'fit flags');}
}
for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){
 const a=wrinkleResponse(.6+i*.01,1+j*.01);
 ck(a.normalGain>=.92-1e-9&&a.normalGain<=1.14+1e-9,'gain');
 ck(a.roughnessDelta>=-.012-1e-9&&a.roughnessDelta<=.025+1e-9,'roughness');
 if(Math.max(1-(.6+i*.01),j*.01)>=.25+1e-9)ck(a.normalGain===1&&a.roughnessDelta===0,'severe suppression');
}
ck(wrinkleResponse(1,1).normalGain===1,'rest');
const report={checks:count,results,notes:'CPU LBS strain and candidate response only. No cloth simulation, collision or runtime shader.'};
if(output)writeFileSync(output,JSON.stringify(report,null,2),{flag:'wx'});
console.log(JSON.stringify(report));
