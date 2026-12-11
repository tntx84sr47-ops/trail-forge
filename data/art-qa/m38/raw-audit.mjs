// M3.8 raw evidence audit. Files verified by an injected loader; no runtime dependency.
export function frameMetrics(intervals) {
  if(!Array.isArray(intervals)||intervals.length<3||intervals.some(x=>typeof x!=="number"||!Number.isFinite(x)||x<=0))throw Error("invalid wall-clock intervals");
  const n=intervals.length, sum=a=>a.reduce((x,y)=>x+y,0), total=sum(intervals);
  if(!Number.isFinite(total))throw Error("interval overflow");
  const sorted=[...intervals].sort((a,b)=>a-b), k=Math.ceil(n*.01), third=Math.floor(n/3);
  const fps=a=>1000*a.length/sum(a);
  return {seconds:total/1000,fps:1000*n/total,onePercentLow:fps(sorted.slice(-k)),p95Ms:sorted[Math.ceil(n*.95)-1],p99Ms:sorted[Math.ceil(n*.99)-1],slowFraction:intervals.filter(x=>x>33).length/n,firstFps:fps(intervals.slice(0,third)),lastFps:fps(intervals.slice(-third))};
}
export function inspectBundle(report,load,baseEvaluate,frameMetrics) {
  const errors=[], missing=[], hashes=new Map();
  const reject=s=>errors.push(s), absent=s=>missing.push(s);
  const digest=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
  const nonempty=v=>typeof v==="string"&&v.trim().length>0;
  const get=(ref,kind,label,unique=false)=>{
    if(!ref||!nonempty(ref.path)||!digest(ref.sha256)){absent(label+" file reference");return null;}
    if(unique&&hashes.has(ref.sha256)){reject(label+" repeats "+hashes.get(ref.sha256));return null;}
    try{
      const file=load(ref.path);
      if(file.sha256!==ref.sha256){reject(label+" SHA256 mismatch");return null;}
      if(file.size<=0){reject(label+" empty file");return null;}
      if(kind==="png"&&(!file.png||file.png.width<1||file.png.height<1)){reject(label+" invalid PNG header");return null;}
      if(kind==="json"&&!file.json){reject(label+" invalid JSON");return null;}
      if(unique)hashes.set(ref.sha256,label);
      return file;
    }catch(e){absent(label+" unavailable: "+e.message);return null;}
  };
  if(!report||typeof report!=="object")return {status:"BLOCKED",missing:["report"],failures:[]};
  const normalized=JSON.parse(JSON.stringify(report));
  const global=report.bundle||{};
  for(const name of ["wd4Evidence","importEvidence","parityEvidence","ownerApproval","assetManifest"]){
    const file=get(global[name],"opaque",name);
    if(file&&name!=="assetManifest"&&report[name]!==global[name].path)reject(name+" path differs from base report");
    if(file&&name==="assetManifest"&&file.gitBlobSha!==report.assetManifestSha)reject("asset manifest Git blob SHA mismatch");
  }
  const checkRun=(r,label,stress=false)=>{
    if(!r||typeof r!=="object"){absent(label+" run");return;}
    const b=r.bundle||{};
    const log=get(b.rawLog,"json",label+" raw log",true);
    if(log&&r.rawLog!==b.rawLog.path)reject(label+" raw log path mismatch");
    if(!stress){
      const png=get(b.capture,"png",label+" capture",true);
      if(png&&(png.png.width!==r.width||png.png.height!==r.height))reject(label+" capture dimensions differ");
      if(png&&r.capture!==b.capture.path)reject(label+" capture path mismatch");
      get(b.clip,"opaque",label+" motion clip",true);
    }
    if(!log)return;
    const d=log.json;
    if(d.version!==1||d.clock!=="monotonic-wall-clock-ms")reject(label+" unsupported clock or log version");
    for(const f of ["sha","hardware","os","backend","physical","thermalState"])if(d[f]!==r[f])reject(label+" raw "+f+" mismatch");
    if(!stress)for(const f of ["engine","quality","seed","actorCount","width","height","internalWidth","internalHeight","cameraHash","lightingHash","poseHash","routeHash"])if(d[f]!==r[f])reject(label+" raw "+f+" mismatch");
    for(const f of ["crashed","peakMemoryMb",...(stress?["memoryWarning"]:["drawCalls","triangles"])])if(d[f]!==r[f])reject(label+" raw "+f+" mismatch");
    if(stress&&d.scene!=="stress")reject(label+" raw scene mismatch");
    if(!stress&&d.scene!==label.split("/")[1])reject(label+" raw scene mismatch");
    if(d.device!==label.split("/")[0])reject(label+" raw device mismatch");
    try{
      const m=frameMetrics(d.intervalsMs);
      for(const [f,v] of Object.entries(m)){
        if(stress&&!["seconds","firstFps","lastFps"].includes(f))continue;
        const declared=r[f];
        const tolerance=f==="seconds"?.05:f==="slowFraction"?.00005:.05;
        if(typeof declared!=="number"||!Number.isFinite(declared)||Math.abs(v-declared)>tolerance)reject(label+" declared "+f+" differs from raw");
        r[f]=v;
      }
    }catch(e){reject(label+" "+e.message);}
  };
  for(const p of Array.isArray(normalized.pairs)?normalized.pairs:[]){
    if(!p||typeof p!=="object")continue;
    const id=p.device+"/"+p.scene;
    const review=get(p.bundle?.reviewEvidence,"opaque",id+" review evidence",true);
    if(review&&p.reviewEvidence!==p.bundle.reviewEvidence.path)reject(id+" review path mismatch");
    checkRun(p.before,id+"/before");
    checkRun(p.after,id+"/after");
  }
  for(const r of Array.isArray(normalized.stress)?normalized.stress:[])if(r)checkRun(r,r.device+"/stress",true);
  const gate=baseEvaluate(normalized);
  return {status:errors.length||gate.failures.length?"FAIL":missing.length||gate.missing.length?"BLOCKED":"EVIDENCE_COMPLETE",missing:[...gate.missing,...missing],failures:[...gate.failures,...errors]};
}
