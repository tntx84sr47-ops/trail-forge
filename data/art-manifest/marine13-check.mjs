import assert from 'node:assert/strict';
import {marineCargoStudy} from './marine13-cargo.mjs';
export function auditMarine13(doc){
 let checks=0,rows=[],maxError=0,minClear=Infinity;const check=(v,m)=>{checks++;assert.ok(v,m)},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 for(const kind of ['fish-crate','cargo_barrel'])for(const height of [.35,.50,.65,.80])for(const reach of [.50,.55,.60,.65])for(const load of [0,.5,1]){
 const opt={height,destination:height+.1,reach,load},a=marineCargoStudy(doc,kind,{...opt,style:'original'}),b=marineCargoStudy(doc,kind,opt);let original=0,balanced=0;
 for(let i=0;i<=60;i++){const t=i/60,f=a.sample(t),g=b.sample(t);if(f.ok)original++;if(!g.ok)continue;balanced++;check(g.clearance>=0,'clearance plane');minClear=Math.min(minClear,g.clearance);for(const c of [...g.hands,...g.feet]){const e=dist(c.actual,c.target);maxError=Math.max(maxError,e);check(e<1e-8,'reference contacts');}for(const [j,n] of g.pose.entries()){check(n.t.every(Number.isFinite)&&Math.abs(Math.hypot(...n.q)-1)<1e-8,'unit pose');if(doc.nodes[j].name!=='core')check(JSON.stringify(n.t)===JSON.stringify(doc.nodes[j].translation||[0,0,0]),'no stretch');}}
 rows.push({kind,height,reach,load,original,balanced});
 }
 const nominal=marineCargoStudy(doc,'fish-crate',{height:.65,destination:.75,reach:.55,load:.5});for(let i=0;i<=240;i++)check(nominal.sample(i/240).ok,'nominal dense review');
 const summary=['fish-crate','cargo_barrel'].map(kind=>{const a=rows.filter(r=>r.kind===kind);return {kind,cases:a.length,frames:a.length*61,originalFrames:a.reduce((s,r)=>s+r.original,0),balancedFrames:a.reduce((s,r)=>s+r.balanced,0),originalFull:a.filter(r=>r.original===61).length,balancedFull:a.filter(r=>r.balanced===61).length}});
 console.log('MARINE-13 audit',{checks,maxError,minClear,summary,nominal:241});return {checks,summary,rows};
}

if(typeof process!=='undefined'&&process.argv[1]){const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto');const b=await readFile(process.argv[2]);const sha=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(sha!=='c343cb865887a248614cc2e1e235a1938fbd779b')throw Error('hero blob mismatch');auditMarine13(JSON.parse(b));}
