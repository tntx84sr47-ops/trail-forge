import { frameMetrics, inspectBundle } from './raw-audit.mjs';
import { evaluate } from './evaluate.mjs';
function auditSelfTest(frameMetrics,inspectBundle,evaluate){
  const a="a".repeat(40),b="b".repeat(40),c="c".repeat(40);
  const names=["hero_anatomy","motion_contact","horse_tack","npc_identity","material_response","world_lighting","readability","no_visual_regression"];
  function fixture(){
    const files=new Map();let id=0;
    const put=(path,info={})=>{const sha256=(++id).toString(16).padStart(64,"0");files.set(path,{size:100,sha256,...info});return {path,sha256};};
    const r={version:1,baseSha:a,candidateSha:b,assetManifestSha:c,wd4Approved:true,bundle:{},pairs:[],stress:[]};
    for(const k of ["wd4Evidence","importEvidence","parityEvidence","ownerApproval","assetManifest"]){const ref=put(k+".txt",{gitBlobSha:c});r.bundle[k]=ref;if(k!=="assetManifest")r[k]=ref.path;}
    function run(device,scene,side){
      const stress=scene==="stress", label=device+"/"+scene+"/"+side;
      const intervalsMs=Array(stress?108000:7200).fill(1000/60);
      const m=frameMetrics(intervalsMs);
      const x={...m,sha:side==="before"?a:b,physical:true,hardware:device,os:"synthetic",backend:side==="before"?"webgl":"metal",engine:side==="before"?"Web":"Godot 4.5",quality:"medium",seed:42,actorCount:5,width:1920,height:1080,internalWidth:1920,internalHeight:1080,cameraHash:"cam",lightingHash:"light",poseHash:"pose",routeHash:"route",thermalState:"nominal",crashed:false,memoryWarning:false,peakMemoryMb:500,drawCalls:100,triangles:10000};
      const log=put(label+".json",{json:{...x,version:1,clock:"monotonic-wall-clock-ms",device,scene,intervalsMs}});
      x.rawLog=log.path;x.bundle={rawLog:log};
      if(!stress){x.bundle.capture=put(label+".png",{png:{width:x.width,height:x.height}});x.capture=x.bundle.capture.path;x.bundle.clip=put(label+".mp4");}
      else x.device=device;
      return x;
    }
    for(const device of ["iphone","macbook_m2_8gb"]){
      for(const scene of ["camp","forest_river","market_stable"]){
        const ref=put(device+"/"+scene+"/review.txt");
        r.pairs.push({device,scene,before:run(device,scene,"before"),after:run(device,scene,"after"),reviewer:"synthetic",reviewEvidence:ref.path,bundle:{reviewEvidence:ref},visual:Object.fromEntries(names.map(n=>[n,"pass"]))});
      }
      r.stress.push(run(device,"stress","after"));
    }
    return {r,files};
  }
  let count=0;
  const assert=(cond,label)=>{if(!cond)throw Error(label);count++};
  const m=frameMetrics([16,16,16,50]);
  assert(Math.abs(m.fps-40.81632653)<1e-6,"mean reciprocal of mean dt");
  assert(m.onePercentLow===20&&m.p95Ms===50&&m.p99Ms===50,"tail percentiles");
  assert(m.slowFraction===.25&&m.firstFps===62.5&&m.lastFps===20,"slow and thirds");
  for(const x of [[],[1,2,0],[1,2,NaN],[1,2,Infinity],[1,2,-3],["1",2,3]]){let bad=false;try{frameMetrics(x)}catch{bad=true}assert(bad,"invalid intervals");}
  const cases=[
    ["complete",()=>{},"EVIDENCE_COMPLETE"],
    ["missing log",({files,r})=>files.delete(r.pairs[0].after.rawLog),"BLOCKED"],
    ["changed hash",({files,r})=>files.get(r.pairs[0].after.rawLog).sha256="f".repeat(64),"FAIL"],
    ["wrong resolution",({files,r})=>files.get(r.pairs[0].after.capture).png.width=960,"FAIL"],
    ["missing clip",({r})=>delete r.pairs[0].after.bundle.clip,"BLOCKED"],
    ["duplicate capture",({r})=>{r.pairs[0].after.bundle.capture=r.pairs[0].before.bundle.capture;r.pairs[0].after.capture=r.pairs[0].before.capture},"FAIL"],
    ["inflated fps",({r})=>r.pairs[0].after.fps=70,"FAIL"],
    ["clock clamped",({files,r})=>files.get(r.pairs[0].after.rawLog).json.clock="simulation-delta","FAIL"],
    ["raw fallback",({files,r})=>files.get(r.pairs[0].after.rawLog).json.backend="opengl","FAIL"],
    ["wrong raw scene",({files,r})=>files.get(r.pairs[0].after.rawLog).json.scene="camp2","FAIL"],
    ["stress too short",({files,r})=>files.get(r.stress[0].rawLog).json.intervalsMs=[16,16,16],"FAIL"],
    ["manifest wrong",({files,r})=>files.get(r.bundle.assetManifest.path).gitBlobSha=a,"FAIL"],
    ["fake png",({files,r})=>delete files.get(r.pairs[0].after.capture).png,"FAIL"],
    ["missing approval evidence",({r})=>delete r.bundle.ownerApproval,"BLOCKED"],
    ["raw memory mismatch",({files,r})=>files.get(r.stress[0].rawLog).json.peakMemoryMb=10,"FAIL"],
    ["absent report",f=>{f.r=null},"BLOCKED"]
  ];
  for(const [label,mutate,expected] of cases){
    const f=fixture();mutate(f);
    const result=inspectBundle(f.r,p=>{if(!f.files.has(p))throw Error("missing");return f.files.get(p)},evaluate,frameMetrics);
    assert(result.status===expected,label+" got "+result.status+" "+JSON.stringify(result).slice(0,500));
  }
  return count;
}
console.log('Raw audit synthetic checks:',auditSelfTest(frameMetrics,inspectBundle,evaluate));
