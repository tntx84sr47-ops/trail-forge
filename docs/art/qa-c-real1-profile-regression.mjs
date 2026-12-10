// QA-C source-only C4 replay. Run from repo root. No browser/renderer.
import {readFileSync} from 'node:fs';
const paths=['client/src/main.ts','client/src/render/quality.ts','client/src/render/dyn-res.ts','client/src/render/terrain-normals.ts'];
function run(src){
 const [main,q,dr,nr]=paths.map(p=>src[p]);
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error('source layout changed: '+a);return s.slice(i,j)};
 const profile=cut(q,'export function profileFor','const ORDER:').replace(/export /g,'').replace(/q: Q, ctx: \{ software: boolean; saver: boolean; dpr\?: number \}\): Profile/,'q, ctx)');
 const dyn=dr.replace(/^export type .*$/gm,'').replace(/export /g,'').replace(/private /g,'').replace(/: DynResOpts\b/g,'').replace(/: number(?: \| null)?/g,'').replace(/: void/g,'');
 const normal=nr.replace(/export /g,'').replace(/: number|: boolean|: 'low' \| 'medium' \| 'high' \| 'ultra'/g,'');
 const block=cut(main,'  if (autoQActive && (!bench || benchDyn) && dynRes.lite !== dynLiteOn)','  // ==== LEAD end ====').replace(/\(window as unknown as \{ __tfDynLite\?: \{ t: number; on: boolean; ms: number \}\[\] \}\)/g,'window');
 const apply=cut(main,'function applyQuality()','\nconst scene =');
 const assignments=apply.split('\n').filter(s=>/fx.groundDetail.value = p.groundDetail|fx.waterQ.value = p.water|sky.sun.shadow.radius = p.atmosphere|sky.sun.shadow.blurSamples = p.atmosphere|dynRes.setCap\(pixelRatio\)|^\s*dynLiteSaved = null;|^\s*dynLiteOn = false;/.test(s)).join('\n');
 for(const marker of ['fx.groundDetail.value = p.groundDetail','fx.waterQ.value = p.water','dynRes.setCap(pixelRatio)'])if(!assignments.includes(marker))throw Error('missing assignment '+marker);
 const make=new Function(profile+dyn+normal+'\nreturn function(){const dynRes=new DynRes(2),fx={groundDetail:{value:0},waterQ:{value:0}},sky={sun:{shadow:{radius:0,blurSamples:0}}},window={},performance={now:()=>0};let dynLiteOn=false,dynLiteSaved=null;const autoQActive=true,bench=false,benchDyn=false;function apply(q,saver){const p=profileFor(q,{software:false,saver,dpr:3}),pixelRatio=p.pixelRatio;'+assignments+'\nreturn p}function step(){'+block+'}function values(){return {g:fx.groundDetail.value,w:fx.waterQ.value,r:sky.sun.shadow.radius,b:sky.sun.shadow.blurSamples}}return {dynRes,apply,step,values,wantExtraTerrainNormals};}')();
 const rows=[];for(const from of ['low','medium','high','ultra'])for(const to of ['low','medium','high','ultra'])for(const saver of [false,true]){
 const x=make();x.apply(from,false);let frames=0;for(let t=0;t<=60000&&!x.dynRes.lite;t+=25){x.dynRes.frame(t,25);frames++}if(!x.dynRes.lite)throw Error('lite fixture not entered');x.step();x.apply(to,saver);const expected=x.values();x.step();const actual=x.values();rows.push({from,to,saver,frames,expected,actual,pass:Object.keys(expected).every(k=>expected[k]===actual[k]),extraWithoutMaps:actual.g>1.5&&!x.wantExtraTerrainNormals(to)});
 }
 return {pass:rows.every(r=>r.pass&&!r.extraWithoutMaps),rows,limitations:'Extracted source assignments and transition block, mock renderer. Not full applyQuality or actual browser/GPU. Re-review extractor if owner changes layout.'};
}
try {const r=run(Object.fromEntries(paths.map(p=>[p,readFileSync(p,'utf8')])));console.log(JSON.stringify(r,null,2));if(!r.pass)process.exitCode=1;}catch(e){console.error('QA-C source layout/runner blocked:',e);process.exitCode=2;}
