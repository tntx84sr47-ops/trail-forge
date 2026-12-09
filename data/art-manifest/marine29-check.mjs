import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMarine28Pilot} from './marine28-contact.mjs';
import {marine28Sample} from './marine28-review.mjs';
import {marine29Skin} from './marine29-skin.mjs';
import {marine29TrouserWeights} from './marine29-weights.mjs';
import {marine29Rows,marine29Grid,marine29Contacts,marine29OarRows} from './marine29-collision.mjs';
import {marine27SupportedBody} from './marine27-support.mjs';
import {marine27ShortOar} from './marine27-short-oar.mjs';
import {marine26Prepare} from './marine26-exact.mjs';
const doc=JSON.parse(readFileSync(process.argv[2],'utf8'));
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m)},p=createMarine28Pilot(doc),a=marine29Skin(doc,p),b=marine29Skin(doc,p,{weightOverride:marine29TrouserWeights}),dist=(x,y)=>Math.hypot(...x.map((v,k)=>v-y[k]));
let rest=0,changed=0;
for(const s of [a,b])for(const [i,m] of s.sample(p.rest()).entries())for(let j=0;j<m.P.length;j++){const e=dist(m.P[j],a.prims[i].P[j]);check(e<2e-7,'bind pose reconstruction');rest=Math.max(rest,e);}
for(let i=0;i<a.prims.length;i++)for(let j=0;j<a.prims[i].P.length;j++){
 const old=a.prims[i],n=b.prims[i],modified=JSON.stringify([old.J[j],old.W[j]])!==JSON.stringify([n.J[j],n.W[j]]);
 if(modified){changed++;check(i===0&&old.P[j][1]<.55,'only lower cloth weights changed');}
 check(Math.abs(n.W[j].reduce((x,y)=>x+y,0)-1)<1e-5,'normalized weights');
}
const stats=[];
for(const kind of ['rowboat','ferry']){
 const bodies=['near','mid'].map(l=>marine26Prepare(marine27SupportedBody(kind,l))),o=marine27ShortOar(kind),floor=kind==='rowboat'?.08:.35,tag=kind==='rowboat'?'cloth/floor':'cloth/deck';let oldHits=0,newHits=0,oldSole=0,newSole=0,seat=0,oldOar=0,newOar=0,frames=0,pairs=0,minOld=Infinity,minNew=Infinity;
 for(const effort of [0,.5,1])for(let i=0;i<=24;i++){const q=marine28Sample(p,kind,i/24,effort);check(q.ok,'point targets');const m=a.sample(q.pose),n=b.sample(q.pose),g=marine29Grid(marine29Rows(m)),h=marine29Grid(marine29Rows(n));
 minOld=Math.min(minOld,...m[0].P.map(v=>v[1]-floor));minNew=Math.min(minNew,...n[0].P.map(v=>v[1]-floor));
 for(let j=1;j<m.length;j++)for(let k=0;k<m[j].P.length;k++)check(dist(m[j].P[k],n[j].P[k])===0,'untouched skin and footwear');
 for(const body of bodies){const x=marine29Contacts(g,body),y=marine29Contacts(h,body);frames++;pairs+=x.pairs+y.pairs;oldHits+=x.counts[tag]??0;newHits+=y.counts[tag]??0;const sole=kind==='rowboat'?'sole/floor':'sole/deck';oldSole+=x.counts[sole]??0;newSole+=y.counts[sole]??0;seat+=y.counts['cloth/seats']??0;check((y.counts[tag]??0)===0,'candidate cloth floor clear');}
 for(const c of q.contacts){const r=marine29OarRows(o,c.oar),x=marine29Contacts(g,r),y=marine29Contacts(h,r);oldOar+=x.hits;newOar+=y.hits;check((x.counts['skin/oar']??0)===(y.counts['skin/oar']??0),'skin/oar contact remains unchanged');}
 }
 check(oldHits>0&&newHits===0&&oldSole===newSole&&newSole>0&&newOar>0,'retain remaining contact blockers');
 stats.push({kind,frames,pairs,oldHits,newHits,oldSole,newSole,seat,oldOar,newOar,minOld,minNew});
}
console.log('MARINE-29 PASS',checks,{rest,changed,stats});
