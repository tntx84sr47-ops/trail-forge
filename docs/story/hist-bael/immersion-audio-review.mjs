// HIST-IMMERSION isolated review, source main 8ac005b94ca5c30fdf75b1d41b9a546e2ca21d1f.
// Actual copied helper/class method bodies, TS annotations removed. No audio context, renderer or device.
// stop callbacks mocked. Same-name gate is documented behavior; not proof of an audible defect.
// quiet helper nonfinite diagnostic only; upstream engine clamps volume separately.
const QUIET_SOFT_CAP=.58;
function falloff(dist,range) {
  if (dist >= range) return 0;
  const t = 1 - dist / range;
  return t * t;
}

function quietTargetMaster(opts) {
  if (opts.muted) return 0;
  const m = Math.max(0, Math.min(1, opts.master));
  return opts.quiet ? Math.min(m, QUIET_SOFT_CAP) : m;
}

function shouldDialogueDuck(i) {
  if (i.dialog != null) return true;
  if ((i.sceneCount ?? 0) > 0) return true;
  if (i.panel === 'dialog') return true;
  return false;
}

class VoicePool {
  active=[];
  last=new Map();
  limit=8;
  prune(now) {for(let i=this.active.length-1;i>=0;i--)if(this.active[i].ends<=now)this.active.splice(i,1);}
  setLimit(limit) {this.limit=Math.max(1,Math.min(8,limit|0));while(this.active.length>this.limit)this.evict(this.victim());}
  victim() {let k=0;for(let i=1;i<this.active.length;i++){const a=this.active[i],b=this.active[k];if(a.priority<b.priority||(a.priority===b.priority&&a.started<b.started))k=i;}return k;}
  evict(i) {this.active.splice(i,1)[0]?.stop();}
  reserve(name,priority,now) {
    this.prune(now);if(now-(this.last.get(name)??-Infinity)<.09)return false;
    if(this.active.length>=this.limit){const i=this.victim();if(this.active[i].priority>priority)return false;this.evict(i);}
    this.last.set(name,now);return true;
  }
  add(v) {this.active.push(v);}
  stopVoice(stop){for(let i=this.active.length-1;i>=0;i--)if(this.active[i].stop===stop){this.evict(i);return;}}
  stopName(name) {for(let i=this.active.length-1;i>=0;i--)if(this.active[i].name===name)this.evict(i);}
  stopAll() {while(this.active.length)this.evict(this.active.length-1);}
}

function run(){
 const cases=[];const add=(name,pass,diagnostic=false)=>cases.push({name,pass,diagnostic});
 let samples=0,passed=0;
 for(const range of [12,20,40]){let last=1;for(let i=0;i<=1000;i++){const g=falloff(i*range/1000,range);samples++;if(g>=0&&g<=1&&g<=last+1e-12)passed++;last=g;}}
 add("falloff boundaries",falloff(0,12)===1&&falloff(6,12)===.25&&falloff(12,12)===0);
 let qTotal=0,qPassed=0;for(let i=-20;i<=120;i++)for(const quiet of [true,false])for(const muted of [true,false]){const m=i/100,g=quietTargetMaster({master:m,muted,quiet});qTotal++;if(g>=0&&g<=1&&(!quiet||g<=.58)&&(!muted||g===0))qPassed++;}
 add("quiet cap",quietTargetMaster({master:1,muted:false,quiet:true})===.58);
 add("nonfinite master not independently rejected",Number.isNaN(quietTargetMaster({master:NaN,muted:false,quiet:true})),true);
 for(const [i,e] of [[{},false],[{dialog:{}},true],[{sceneCount:1},true],[{panel:"dialog"},true],[{panel:"inventory"},false]])add("duck "+JSON.stringify(i),shouldDialogueDuck(i)===e);
 let pool=new VoicePool(),stopped=[];const start=(name,priority,t,end=10)=>{if(!pool.reserve(name,priority,t))return false;pool.add({name,priority,started:t,ends:end,stop:()=>stopped.push(name)});return true;};
 pool.setLimit(2);add("two admitted",start("amb",0,0)&&start("alert",3,.1)&&pool.active.length===2);
 add("priority evicts background",start("dialog",4,.2)&&stopped.join()==="amb"&&pool.active.length===2);
 add("low priority rejected",!start("wind",0,.3)&&pool.active.length===2);
 pool.setLimit(1);add("battery shrink preserves higher priority",pool.active.length===1&&pool.active[0].name==="dialog");
 pool.stopAll();add("stop all",pool.active.length===0);
 pool=new VoicePool();stopped=[];add("same-name short gap suppresses second source",start("hammer",1,1)&&!start("hammer",1,1.05),true);
 add("same-name after gap",start("hammer",1,1.10));
 pool=new VoicePool();pool.setLimit(0);add("limit lower bound",pool.limit===1);
 return {cases,samples,passed,qTotal,qPassed};
}
const r=run();console.log(JSON.stringify(r,null,2));if(r.cases.some(x=>!x.pass)||r.samples!==r.passed||r.qTotal!==r.qPassed)process.exitCode=1;
