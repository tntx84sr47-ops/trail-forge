import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMatrix} from './material-calibration-matrix.mjs';
import {matchGrayExposure,analyzeGrayMatchedMatrix} from './gray-matched-calibration.mjs';
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const rig=JSON.parse(readFileSync(new URL('../../../../data/art/native/m37-calibration-v1.json',import.meta.url),'utf8'));
const spec=JSON.parse(readFileSync(new URL('../../../../data/art/cinematic-lighting-v1.json',import.meta.url),'utf8'));
const neutral=x=>[{scene:[x,x,x]}];
const m=matchGrayExposure(neutral(.18),0);ok(m.status==='MATCHED','anchor');ok(Math.abs(m.candidateEV)<1e-9,'anchor EV');ok(Math.abs(m.residual)<1e-10,'anchor residual');
ok(matchGrayExposure(neutral(0),0).status==='NO_SIGNAL','black no signal');
let rejected=false;try{matchGrayExposure([],0);}catch{rejected=true;}ok(rejected,'empty');
const rows=analyzeGrayMatchedMatrix(buildMatrix(rig,spec));
ok(rows.length===8,'conditions');
let summary=[];
for(const row of rows){
 const m=row.match;ok(m.candidateEV>=-.65&&m.candidateEV<=.65,'bounded');ok(Number.isFinite(m.residual),'finite');ok(m.status==='MATCHED'?Math.abs(m.residual)<1e-9:m.status==='LOWER_BOUND'?m.residual>=0:m.status==='UPPER_BOUND'?m.residual<=0:m.status==='NO_SIGNAL','status');
 ok(row.patches.length===12,'patch count');ok(!row.visualAccepted&&!row.deviceAccepted,'scope');
 for(const p of row.patches)for(const mode of ['reference','unmatched','matched']){const q=p[mode];ok(q.samples===45,'samples');ok(q.p10>=0&&q.p10<=q.median&&q.median<=q.p90&&q.p90<=255.000001,'quantile order');ok(q.span>=0,'span');}
 for(const t of Object.values(row.totals)){ok(t.samples===540,'total');ok(t.nearBlack>=0&&t.nearBlack<=540&&t.clipped>=0&&t.clipped<=540&&t.nearWhite>=0&&t.nearWhite<=540,'counts');}
 summary.push({condition:row.condition,status:m.status,deltaEV:m.deltaEV,residual:m.residual,referenceBlack:row.totals.reference.nearBlack,unmatchedBlack:row.totals.unmatched.nearBlack,matchedBlack:row.totals.matched.nearBlack,referenceClip:row.totals.reference.clipped,matchedClip:row.totals.matched.clipped,skinLight:row.patches.find(p=>p.id==='skin-light').matched.median,skinDark:row.patches.find(p=>p.id==='skin-dark').matched.median});
}
console.log(JSON.stringify({suite:'M37 gray matched calibration',checks,summary,visualAccepted:false,deviceAccepted:false}));
