// M3.8 evidence validator; no runtime dependency. Evidence references require human verification.
export function evaluate(report) {
  const missing=[], failures=[];
  const need=(condition,label)=>{if(!condition)missing.push(label)};
  const pass=(condition,label)=>{if(!condition)failures.push(label)};
  const str=v=>typeof v==="string"&&v.trim().length>0;
  const sha=v=>typeof v==="string"&&/^[a-f0-9]{40}$/.test(v);
  const num=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
  const pos=v=>num(v)&&v>0;
  const scenes=["camp","forest_river","market_stable"], devices=["iphone","macbook_m2_8gb"];
  const checks=["hero_anatomy","motion_contact","horse_tack","npc_identity","material_response","world_lighting","readability","no_visual_regression"];
  if(!report||typeof report!=="object")return {status:"BLOCKED",missing:["report"],failures:[]};
  need(report.version===1,"version");
  need(sha(report.baseSha)&&sha(report.candidateSha)&&report.baseSha!==report.candidateSha,"distinct full build SHAs");
  need(str(report.wd4Evidence),"WD-4 decision reference");
  need(report.wd4Approved===true,"WD-4 approval");
  need(str(report.assetManifestSha)&&sha(report.assetManifestSha),"asset manifest SHA");
  need(str(report.importEvidence),"Godot import logs");
  need(str(report.parityEvidence),"M2 parity report");
  need(str(report.ownerApproval),"owner approval reference");
  const pairs=Array.isArray(report.pairs)?report.pairs:[];
  const stress=Array.isArray(report.stress)?report.stress:[];
  for(const device of devices){
    for(const scene of scenes){
      const id=device+"/"+scene;
      const matches=pairs.filter(p=>p&&p.device===device&&p.scene===scene);
      need(matches.length===1,id+" exactly one pair");
      if(matches.length!==1)continue;
      const p=matches[0], a=p.before||{}, b=p.after||{};
      for(const [side,r] of [["before",a],["after",b]]){
        const l=id+"/"+side;
        need(r.physical===true,l+" physical device");
        for(const f of ["hardware","os","backend","engine","quality","cameraHash","lightingHash","poseHash","routeHash","capture","rawLog","thermalState"])need(str(r[f]),l+" "+f);
        need(r.seed===42,l+" seed 42");
        need(Number.isInteger(r.actorCount)&&r.actorCount>=1,l+" actor count");
        for(const f of ["width","height","internalWidth","internalHeight"])need(Number.isInteger(r[f])&&r[f]>0,l+" "+f);
        need(pos(r.seconds)&&r.seconds>=120,l+" 120 s");
        need(r.sha===(side==="before"?report.baseSha:report.candidateSha)&&sha(r.sha),l+" build SHA");
        for(const f of ["fps","onePercentLow","p95Ms","p99Ms","slowFraction","firstFps","lastFps","peakMemoryMb","drawCalls","triangles"])need(num(r[f]),l+" "+f);
        if(num(r.slowFraction))pass(r.slowFraction<=1,l+" valid slow fraction");
        if(num(r.p95Ms)&&num(r.p99Ms))pass(r.p99Ms>=r.p95Ms,l+" percentile ordering");
        need(typeof r.crashed==="boolean",l+" crash status");
        if(r.crashed===true)pass(false,l+" crash");
      }
      for(const f of ["hardware","os","quality","cameraHash","lightingHash","poseHash","routeHash","seed","actorCount","width","height","internalWidth","internalHeight"])if(a[f]!==undefined&&b[f]!==undefined)pass(a[f]===b[f],id+" unmatched "+f);
      if(str(b.backend))pass(b.backend.toLowerCase()==="metal",id+" candidate actual Metal backend");
      if(str(b.engine))pass(/^godot\b/i.test(b.engine),id+" candidate Godot engine");
      if(num(b.fps))pass(b.fps>=55,id+" mean FPS >=55");
      if(num(b.onePercentLow))pass(b.onePercentLow>=40,id+" 1% low >=40");
      if(num(b.p95Ms))pass(b.p95Ms<=20,id+" p95 <=20 ms");
      if(num(b.slowFraction))pass(b.slowFraction<=0.01,id+" <=1% frames >33 ms");
      if(num(b.firstFps)&&num(b.lastFps))pass(b.firstFps>0&&b.lastFps>=0.9*b.firstFps,id+" thermal tail >=90%");
      need(str(p.reviewer),id+" named visual reviewer");
      need(str(p.reviewEvidence),id+" review evidence");
      for(const c of checks){
        const v=p.visual?.[c];
        need(v==="pass"||v==="fail",id+" visual "+c);
        if(v==="fail")pass(false,id+" visual "+c);
      }
    }
    const runs=stress.filter(r=>r&&r.device===device);
    need(runs.length===1,device+" exactly one stress run");
    if(runs.length!==1)continue;
    const r=runs[0];
    need(r.physical===true&&r.sha===report.candidateSha&&sha(r.sha),device+" stress provenance");
    need(str(r.hardware)&&str(r.os)&&str(r.rawLog)&&str(r.thermalState),device+" stress evidence");
    for(const scene of scenes){
      const p=pairs.find(p=>p&&p.device===device&&p.scene===scene);
      if(p?.after&&str(r.hardware)&&str(p.after.hardware))pass(r.hardware===p.after.hardware&&r.os===p.after.os,device+" stress same device/OS "+scene);
    }
    need(pos(r.seconds)&&r.seconds>=1800,device+" >=30 min stress");
    need(num(r.firstFps)&&num(r.lastFps)&&num(r.peakMemoryMb),device+" stress metrics");
    if(num(r.firstFps)&&num(r.lastFps))pass(r.firstFps>0&&r.lastFps>=0.9*r.firstFps,device+" stress thermal tail >=90%");
    need(typeof r.crashed==="boolean"&&typeof r.memoryWarning==="boolean",device+" stress crash/memory status");
    if(r.crashed===true||r.memoryWarning===true)pass(false,device+" stress crash or memory warning");
    need(str(r.backend),device+" stress backend");
    if(str(r.backend))pass(r.backend.toLowerCase()==="metal",device+" stress actual Metal");
  }
  return {status:failures.length?"FAIL":missing.length?"BLOCKED":"EVIDENCE_COMPLETE",missing,failures};
}
