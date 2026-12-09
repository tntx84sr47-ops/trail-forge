import assert from 'node:assert/strict';
import {createMarineContactPilot} from './marine11-contact.mjs';
export function auditMarine11(doc){
 const p=createMarineContactPilot(doc),offset=[-.18,.16],stats=[];let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 for(const kind of ['rowboat','ferry'])for(const effort of [0,.25,.5,.75,1]){
  let original=0,compact=0,error=0,maxAngularStep=0,last=null,first=null,bladeMin=Infinity,bladeMax=-Infinity;
  for(let i=0;i<=240;i++){const t=i/240,a=p.sample(kind,t,effort,offset,'original'),b=p.sample(kind,t,effort,offset,'compact');if(a.ok)original++;if(!b.ok){last=null;continue;}compact++;
   for(const c of b.contacts){error=Math.max(error,dist(c.hand,c.grip),dist(c.foot,c.footTarget));check(dist(c.hand,c.grip)<1e-8&&dist(c.foot,c.footTarget)<1e-8,'contact residual');check(Math.abs(dist(c.oar.pivot,c.oar.blade)-1.4)<1e-8&&Math.abs(dist(c.oar.pivot,c.oar.grip)-.69)<1e-8,'lever');bladeMin=Math.min(bladeMin,c.oar.blade[1]);bladeMax=Math.max(bladeMax,c.oar.blade[1]);}
   for(const [j,n] of b.pose.entries()){check(n.t.every(Number.isFinite)&&Math.abs(Math.hypot(...n.q)-1)<1e-8,'finite unit pose');if(j!==doc.nodes.findIndex(n=>n.name==='core'))check(JSON.stringify(n.t)===JSON.stringify(doc.nodes[j].translation||[0,0,0]),'no bone stretch');if(last){let d=Math.abs(n.q.reduce((s,x,k)=>s+x*last.pose[j].q[k],0));maxAngularStep=Math.max(maxAngularStep,2*Math.acos(Math.min(1,d))*180/Math.PI);}}
   if(!first)first=b;if(last)check(dist(last.root,b.root)<1e-12,'fixed root');last=b;
  }
  if(compact===241){check(JSON.stringify(first.pose)===JSON.stringify(last.pose),'loop closure');if(effort===1)check(bladeMin<-.30&&bladeMax>.15,'working and recovery water heights');}
  stats.push({kind,effort,original,compact,error,maxAngularStep,bladeMin,bladeMax});
 }
 console.log('MARINE-11 audit',checks,stats);return {checks,stats};
}

if(typeof process!=='undefined'&&process.argv[1]){const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto');const path=process.argv[2];if(!path)throw Error('usage: node marine11-check.mjs <pinned-hero.gltf>');const b=await readFile(path);const sha=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(sha!=='c343cb865887a248614cc2e1e235a1938fbd779b')throw Error('hero blob mismatch '+sha);auditMarine11(JSON.parse(b));}
