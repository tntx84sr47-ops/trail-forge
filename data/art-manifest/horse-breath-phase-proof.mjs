// M3.3 offline reference and self-contained audit. No runtime hooks.
// Frequencies match horse-idle-bake.mjs; phase is in cycles. Keep this clock during attention.
// Run: node data/art-manifest/horse-breath-phase-proof.mjs
// JS isolate executed the exact function and audit bodies before commit. Node/Godot not run.
function breathTransition(phase,fromHz,toHz,duration,t,weights=[0,0,0,0,0]){
 if(![phase,fromHz,toHz,duration,t].every(Number.isFinite)||fromHz<=0||toHz<=0||duration<=0||t<0||weights.length!==5||weights.some(w=>!Number.isFinite(w)||w<0||w>1))throw Error('invalid breath transition');
 const u=Math.min(t/duration,1),integral=u**6-3*u**5+2.5*u**4;
 const cycles=phase+fromHz*Math.min(t,duration)+(toHz-fromHz)*duration*integral+toHz*Math.max(0,t-duration);
 const w=(1-Math.cos(2*Math.PI*cycles))/2;
 return {phase:cycles,weights:[w,...weights.slice(1)]};
}

function audit(){
 const hz=[3/12,4/12,5/12],durations=[.35,.6,1.2],rates=[30,60,120],stats={scenarios:0,intervals:0,maxBoundaryWeightError:0,maxFrequencyErrorHz:0,maxFlexError:0,maxHardCutMm:0,perHz:{},invalidRejected:0};
 const check=(ok,msg)=>{if(!ok)throw Error(msg);},a=15.878,base=[0,.1,.2,.3,.4],e=1e-6;
 for(const f0 of hz)for(const f1 of hz)for(const d of durations)for(let p=0;p<24;p++)for(const rate of rates){
  const phase=p/24;
  const sample=t=>breathTransition(phase,f0,f1,d,t,base);
  const first=sample(0),end=sample(d),startExpected=(1-Math.cos(2*Math.PI*phase))/2,endExpected=phase+(f0+f1)*d/2;
  stats.maxBoundaryWeightError=Math.max(stats.maxBoundaryWeightError,Math.abs(first.weights[0]-startExpected),Math.abs(end.weights[0]-(1-Math.cos(2*Math.PI*endExpected))/2));
  stats.maxFrequencyErrorHz=Math.max(stats.maxFrequencyErrorHz,Math.abs((sample(e).phase-first.phase)/e-f0),Math.abs((end.phase-sample(d-e).phase)/e-f1),Math.abs((sample(d+e).phase-end.phase)/e-f1));
  stats.maxHardCutMm=Math.max(stats.maxHardCutMm,a*first.weights[0]);
  const row=stats.perHz[rate]||={maxStepMm:0,scenarios:0};
  let prev=first;for(let i=1;i<=Math.ceil((d+1)*rate);i++){
   const q=sample(i/rate);check(q.weights.every(w=>w>=0&&w<=1),'range');
   const delta=Math.abs(q.weights[0]-prev.weights[0]);row.maxStepMm=Math.max(row.maxStepMm,delta*a);
   check(delta<=Math.PI*Math.max(f0,f1)/rate+1e-12,'speed bound');
   stats.maxFlexError=Math.max(stats.maxFlexError,...q.weights.slice(1).map((w,j)=>Math.abs(w-base[j+1])));
   stats.intervals++;prev=q;
  }row.scenarios++;stats.scenarios++;
 }
 for(const args of [[0,0,.25,.6,0],[0,.25,.25,0,0],[0,.25,.25,.6,-1],[0,.25,.25,.6,0,[0,2,0,0,0]]]){try{breathTransition(...args);}catch{stats.invalidRejected++;}}
 check(stats.invalidRejected===4&&stats.maxBoundaryWeightError<1e-12&&stats.maxFrequencyErrorHz<1e-8&&stats.maxFlexError===0,'boundary/flex regression');
 return stats;
}

export {breathTransition,audit};
console.log(JSON.stringify(audit(),null,2));
