import assert from 'node:assert/strict';
import {buildMarine} from './marine16-geometry.mjs';
import {auditDeck} from './marine18-deck-audit.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)};
const results=[];
for(const lod of ['near','mid']){
 const m=buildMarine('ferry',lod),a=auditDeck(m);
 check(a.posts.length===10,'ten rail posts');
 for(const p of a.posts){check(p.rail,'rail above every post centre');check(p.supported>=20&&p.samples===25,'deck under at least 80% of probes');check(Math.abs(p.embed-.04)<1e-8,'positive embed');}
 for(const s of a.slots){check(Math.abs(s.deck-.35)<1e-8,'deck under canonical slot centre');}
 results.push(a);
}
check(JSON.stringify(results[0].posts.map(p=>[p.x,p.z]))===JSON.stringify(results[1].posts.map(p=>[p.x,p.z])),'LOD rail anchors');
check(JSON.stringify(buildMarine('ferry','near').sockets)===JSON.stringify(buildMarine('ferry','mid').sockets),'LOD sockets');
console.log('MARINE-18 deck PASS',checks,results.map(a=>({triangles:a.triangles,posts:a.posts.length,rail:a.posts.filter(p=>p.rail).length,support:a.posts.reduce((s,p)=>s+p.supported,0)})));
