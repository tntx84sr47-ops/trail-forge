import assert from 'node:assert/strict';
import {auditGoldenGround} from './m37-golden-ground-audit.mjs';
const bytes=new Uint8Array(251*251*2),view=new DataView(bytes.buffer);
for(let z=0;z<251;z++)for(let x=0;x<251;x++)view.setUint16(2*(z*251+x),x+2*z,true);
const names=['golden-camp','golden-river','golden-market'];
const meta={n:251,cell:2,half:250,origin:[168,-52],hMin:0,hStep:.01,buildings:[{type:'stable'}],bench:{contract:{camera:{back:6.5,up:3.6,look:18,lookUp:1.2,fovY:60,near:.08,far:1600}},spots:names.map((name,i)=>({name,px:168+i*2,pz:-52,heading:0,gy:3.75+i*.01}))}};
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
const run=(m=meta,b=bytes)=>auditGoldenGround(m,b);
const a=run();ok(a.status==='GROUND_DATA_PASS','linear grid');ok(a.rows.length===3,'all spots');ok(a.rows.every(r=>r.error<1e-6),'bilinear sample');ok(a.rows.every(r=>Math.abs(r.clearance-3.665)<1e-6),'camera terrain clearance');ok(!a.visualAccepted&&!a.deviceAccepted,'scope');
const clone=()=>JSON.parse(JSON.stringify(meta));
let x=clone();x.bench.spots[1].gy+=.02;ok(run(x).status==='GROUND_DATA_FAIL','height mismatch');
x=clone();x.buildings=[];ok(run(x).status==='GROUND_DATA_FAIL','stable missing');
for(const m of [{...meta,n:250},{...meta,hStep:0},{...meta,origin:[NaN,0]},{...meta,half:249}]){
 let failed=false;try{run(m);}catch{failed=true;}ok(failed,'invalid grid');
}
x=clone();x.bench.spots[0].px=10000;let failed=false;try{run(x);}catch{failed=true;}ok(failed,'outside grid');
failed=false;try{run(meta,bytes.subarray(1));}catch{failed=true;}ok(failed,'invalid bytes');
console.log(JSON.stringify({suite:'M37 golden ground audit',checks,synthetic:true,visualAccepted:false,deviceAccepted:false}));
