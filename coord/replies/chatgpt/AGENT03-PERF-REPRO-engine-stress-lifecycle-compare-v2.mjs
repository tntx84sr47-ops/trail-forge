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

// Probe V2 accounting invariants; counts are observed events, never allocations.
const kinds=['geometry','material','texture','skeleton','object'];
const actors=['animal','horseLike','npcNear','npcMid','npcFar','remote'];
const cumulative=['observed','eventObservable','disposeEvents','uniqueDisposed','repeatDispose','departures','returns'];
const gauges=['attached','previouslyDisposedAttached'];
const integer=(n,label)=>{if(!Number.isSafeInteger(n)||n<0)throw Error('invalid lifecycle counter '+label);return n;};
export function lifecycle(r) {
  summarize(r);
  if(r.probeVersion!==2||!r.initialResources)throw Error('probe V2 required');
  const snapshots=[r.initialResources,...r.samples.map(s=>s.lifecycle)];
  const coverage=Object.fromEntries(actors.map(k=>[k,{max:0,nonzeroScans:0,changes:0}]));
  let prev;
  for(let i=0;i<snapshots.length;i++){
    const s=snapshots[i],label='scan '+(i+1);
    if(!s||s.scans!==i+1||!s.resources||!s.actors)throw Error('missing or unordered '+label);
    for(const k of actors){
      const n=integer(s.actors[k],label+' '+k);
      coverage[k].max=Math.max(coverage[k].max,n);
      if(n>0)coverage[k].nonzeroScans++;
      if(prev&&n!==prev.actors[k])coverage[k].changes++;
    }
    const entered=integer(s.actorEntered,label+' entered'),exited=integer(s.actorExited,label+' exited');
    if(prev&&(entered<prev.actorEntered||exited<prev.actorExited))throw Error('actor counters regressed '+label);
    const count=actors.reduce((a,k)=>a+s.actors[k],0);
    if(entered-exited!==count)throw Error('actor balance '+label);
    for(const k of kinds){
      const x=s.resources[k];
      if(!x)throw Error('missing resource '+k+' '+label);
      for(const f of [...cumulative,...gauges])integer(x[f],label+' '+k+' '+f);
      if(x.eventObservable>x.observed||x.uniqueDisposed>x.eventObservable||x.previouslyDisposedAttached>Math.min(x.attached,x.uniqueDisposed)||x.attached>x.observed||x.disposeEvents!==x.uniqueDisposed+x.repeatDispose||x.observed+x.returns-x.departures!==x.attached)throw Error('resource balance '+k+' '+label);
      if(k==='object'&&x.eventObservable!==0)throw Error('unexpected object event coverage');
      if(prev)for(const f of cumulative)if(x[f]<prev.resources[k][f])throw Error('counter regressed '+k+' '+f+' '+label);
    }
    if(s.resources.object.attached!==count)throw Error('object/actor count mismatch '+label);
    if(s.resources.object.observed+s.resources.object.returns!==entered||s.resources.object.departures!==exited)throw Error('object/actor history mismatch '+label);
    prev=s;
  }
  const final=snapshots.at(-1),initial=snapshots[0],resources={},anchors={};
  for(const k of kinds){
    const x=final.resources[k],y=initial.resources[k];
    resources[k]={observed:x.observed,eventObservable:x.eventObservable,coverageFraction:x.observed?x.eventObservable/x.observed:null,eventsSinceInstall:x.disposeEvents-y.disposeEvents,uniqueDisposedSinceInstall:x.uniqueDisposed-y.uniqueDisposed,repeatEventsSinceInstall:x.repeatDispose-y.repeatDispose,departuresSinceInstall:x.departures-y.departures,returnsSinceInstall:x.returns-y.returns,finalAttached:x.attached,maxPreviouslyDisposedAttached:Math.max(...snapshots.map(s=>s.resources[k].previouslyDisposedAttached))};
  }
  for(const q of ['low','medium']){
    const rows=r.samples.filter(s=>s.quality===q&&s.ordinal===5&&s.cycle>=r.plan.warmCycles);
    anchors[q]={cycles:rows.map(s=>s.cycle),resources:Object.fromEntries(kinds.map(k=>{
      const attached=rows.map(s=>s.lifecycle.resources[k].attached);
      return [k,{attached,growth:attached.at(-1)-attached[0],range:Math.max(...attached)-Math.min(...attached)}];
    })),pending:rows.map(s=>s.pending)};
  }
  return {scans:snapshots.length,coverage,resources,anchors,actorEntered:final.actorEntered,actorExited:final.actorExited};
}
export function compareLifecycle(a,b){
  const renderer=compare(a,b),baseline=lifecycle(a),candidate=lifecycle(b);
  const delta={};
  for(const k of kinds){
    const x=baseline.resources[k],y=candidate.resources[k];
    delta[k]={repeatEventDelta:y.repeatEventsSinceInstall-x.repeatEventsSinceInstall,observedDelta:y.observed-x.observed,attachedDelta:y.finalAttached-x.finalAttached,coverageFractionDelta:x.coverageFraction===null||y.coverageFraction===null?null:y.coverageFraction-x.coverageFraction,anchorGrowthDelta:Object.fromEntries(['low','medium'].map(q=>[q,candidate.anchors[q].resources[k].growth-baseline.anchors[q].resources[k].growth]))};
  }
  const coverageWarnings=actors.filter(k=>!baseline.coverage[k].nonzeroScans||!candidate.coverage[k].nonzeroScans).map(k=>'actor class absent in at least one capture: '+k);
  if([...Object.values(baseline.anchors),...Object.values(candidate.anchors)].some(a=>a.pending.some(n=>n!==0)))coverageWarnings.push('asset work pending or unknown at anchor');
  return {renderer,baseline,candidate,delta,coverageWarnings,status:'DIAGNOSTIC_ONLY',note:'Repeat dispose events and attached history are observations, not leak or GPU release proof; actor coverage is heuristic and offline remote absence is expected.'};
}
if(process.argv.length===4){try{console.log(JSON.stringify(compareLifecycle(...process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8')))),null,2));}catch(e){console.error(String(e));process.exitCode=1;}}
