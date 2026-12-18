// Compare completed private stress captures. No device/FPS verdict.
// node agent03-engine-stress-compare.mjs baseline.json candidate.json
import { readFileSync } from 'node:fs';
export function summarize(r) {
  if(r.status!=='CAPTURE_COMPLETE'||r.errors?.length||r.actual!==r.expected)throw Error('incomplete or unidentified capture');
  const p=r.plan;
  if(!p||p.cycles!==12||p.dwellFrames!==24||p.warmCycles!==3||JSON.stringify(p.quality)!=='["low","medium"]'||JSON.stringify(p.spots)!=='["camp","forest","village","lake","hill","camp"]'||r.samples.length!==72)throw Error('unexpected capture plan');
  const fields=['geometries','textures','drawCalls','triangles'];
  const groups={low:[],medium:[]};
  for(let i=0;i<72;i++){
    const s=r.samples[i],cycle=Math.floor(i/6),ordinal=i%6,q=p.quality[cycle%2];
    if(s.cycle!==cycle||s.ordinal!==ordinal||s.spot!==p.spots[ordinal]||s.quality!==q||s.stats.quality!==q||s.visible!=='visible')throw Error('sample mismatch '+i);
    for(const k of fields)if(!Number.isFinite(s.stats[k])||s.stats[k]<0)throw Error('invalid counter '+k);
    if(ordinal===5&&cycle>=p.warmCycles)groups[q].push(s);
  }
  const result={};
  for(const [q,rows] of Object.entries(groups)){
    const series={};
    for(const k of fields){const values=rows.map(s=>s.stats[k]);series[k]={values,first:values[0],last:values.at(-1),growth:values.at(-1)-values[0],range:Math.max(...values)-Math.min(...values)};}
    result[q]={count:rows.length,series,pending:rows.map(s=>s.pending),maps:[...new Set(rows.map(s=>s.mapId))]};
  }
  return result;
}
export function compare(a,b){
  if(a.actual===b.actual)throw Error('baseline and candidate must have distinct build identities');
  const baseline=summarize(a),candidate=summarize(b);
  for(const q of ['low','medium'])if(JSON.stringify(baseline[q].maps)!==JSON.stringify(candidate[q].maps))throw Error('different anchor maps');
  const delta={};
  for(const q of ['low','medium']){delta[q]={};for(const k of Object.keys(baseline[q].series)){delta[q][k]={growthDelta:candidate[q].series[k].growth-baseline[q].series[k].growth,finalDelta:candidate[q].series[k].last-baseline[q].series[k].last};}}
  return {baselineBuild:a.actual,candidateBuild:b.actual,baseline,candidate,delta,status:'DIAGNOSTIC_ONLY',note:'Renderer counters and fixed anchor trends are not device memory, leak proof or FPS acceptance.'};
}
if(process.argv.length===4){try{console.log(JSON.stringify(compare(...process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8')))),null,2));}catch(e){console.error(String(e));process.exitCode=1;}}
