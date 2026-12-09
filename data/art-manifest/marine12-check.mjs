import assert from 'node:assert/strict';
import {buildMarine} from './marine01-geometry.mjs';
import {ferryBoardingStudy,auditFerryFootClearance} from './marine12-boarding.mjs';
import {boardingApproach} from './marine12-approach.mjs';
export function auditMarine12(doc){
 let checks=0,frames=0,failed=0,passing=0,worst=Infinity,error=0;const cases=[];const check=(v,m)=>{checks++;assert.ok(v,m)},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 for(const lod of ['near','mid']){const mesh=buildMarine('ferry',lod);for(const gap of [.05,.15,.30])for(const pierY of [.20,.35,.57,.63])for(const side of [-1,1]){
 const b=ferryBoardingStudy(doc,{gap,pierY,side}),l=ferryBoardingStudy(doc,{gap,pierY,side,direction:'leave'});let rejected=0;
 for(let i=0;i<=120;i++){let t=i/120,f=auditFerryFootClearance(b,mesh,t),r=l.sample(1-t);frames++;if(!f.ok||!f.clear){failed++;rejected++;continue;}check(r.ok,'reverse reachable');check(dist(r.root,f.root)<1e-8,'reverse root');worst=Math.min(worst,f.minClearance);for(const c of f.feet){error=Math.max(error,dist(c.actual,c.foot));check(dist(c.actual,c.foot)<1e-8,'sole contact');}for(const [j,n] of f.pose.entries()){check(Math.abs(Math.hypot(...n.q)-1)<1e-8,'unit quaternion');if(doc.nodes[j].name!=='core')check(JSON.stringify(n.t)===JSON.stringify(doc.nodes[j].translation||[0,0,0]),'bone length');}}
 if(!rejected)passing++;cases.push({lod,gap,pierY,side,rejected});
 }}
 for(const yaw of [0,.7,Math.PI,-1.4]){const boat={x:10,y:2,z:20,yaw},pierEnd={x:10-3.44*Math.sin(yaw),z:20-3.44*Math.cos(yaw)},a={boat,pierEnd,pierY:2.57,pierYaw:yaw,docked:true,obstacleFree:true};const good=boardingApproach(a);check(good.ok&&Math.abs(good.gap-.2)<1e-8,'rotated approach');for(const bad of [{docked:false},{mounted:true},{cart:true},{ledCount:1},{obstacleFree:false},{pierYaw:yaw+.2},{pierEnd:{x:100,z:100}}])check(!boardingApproach({...a,...bad}).ok,'unsafe rejected');}
 check(!ferryBoardingStudy(doc,{gap:.5}).ok,'large gap rejected');check(!ferryBoardingStudy(doc,{pierY:.8}).ok,'high pier rejected');
 console.log('MARINE-12 audit',{checks,frames,failed,passing,totalCases:cases.length,worst,error,failures:cases.filter(x=>x.rejected)});return {cases,checks,frames,failed,passing};
}

if(typeof process!=='undefined'&&process.argv[1]){const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto');const b=await readFile(process.argv[2]);const sha=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(sha!=='c343cb865887a248614cc2e1e235a1938fbd779b')throw Error('hero blob mismatch');auditMarine12(JSON.parse(b));}
