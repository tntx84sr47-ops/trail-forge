import { evaluate } from './evaluate.mjs';
function selfTest(evaluate){
  const sha="a".repeat(40), candidate="b".repeat(40), manifest="c".repeat(40);
  const checks=["hero_anatomy","motion_contact","horse_tack","npc_identity","material_response","world_lighting","readability","no_visual_regression"];
  const r={version:1,baseSha:sha,candidateSha:candidate,assetManifestSha:manifest,wd4Evidence:"synthetic",wd4Approved:true,importEvidence:"synthetic",parityEvidence:"synthetic",ownerApproval:"synthetic",pairs:[],stress:[]};
  for(const device of ["iphone","macbook_m2_8gb"]){
    const common={physical:true,hardware:device,os:"synthetic",backend:"metal",engine:"Godot 4.5",quality:"medium",cameraHash:"cam",lightingHash:"light",poseHash:"pose",routeHash:"route",capture:"synthetic",rawLog:"synthetic",thermalState:"nominal",seed:42,actorCount:5,width:1920,height:1080,internalWidth:1920,internalHeight:1080,seconds:120,fps:60,onePercentLow:45,p95Ms:18,p99Ms:25,slowFraction:.005,firstFps:60,lastFps:57,peakMemoryMb:500,drawCalls:100,triangles:10000,crashed:false};
    for(const scene of ["camp","forest_river","market_stable"])r.pairs.push({device,scene,before:{...common,sha,engine:"Web",backend:"webgl"},after:{...common,sha:candidate},reviewer:"synthetic",reviewEvidence:"synthetic",visual:Object.fromEntries(checks.map(c=>[c,"pass"]))});
    r.stress.push({...common,sha:candidate,device,seconds:1800,memoryWarning:false});
  }
  const cases=[
    ["complete",()=>{},"EVIDENCE_COMPLETE"],
    ["empty",x=>{x.pairs=[]},"BLOCKED"],
    ["fallback",x=>{x.pairs[0].after.backend="opengl"},"FAIL"],
    ["software",x=>{x.pairs[0].after.physical=false},"BLOCKED"],
    ["camera mismatch",x=>{x.pairs[0].after.cameraHash="other"},"FAIL"],
    ["internal resolution mismatch",x=>{x.pairs[0].after.internalWidth=960},"FAIL"],
    ["low fps",x=>{x.pairs[0].after.fps=54.9},"FAIL"],
    ["low 1% low",x=>{x.pairs[0].after.onePercentLow=39},"FAIL"],
    ["bad p95",x=>{x.pairs[0].after.p95Ms=21},"FAIL"],
    ["bad p99 order",x=>{x.pairs[0].after.p99Ms=10},"FAIL"],
    ["thermal",x=>{x.pairs[0].after.lastFps=53},"FAIL"],
    ["stress",x=>{x.stress[0].seconds=1799},"BLOCKED"],
    ["stress memory",x=>{x.stress[0].memoryWarning=true},"FAIL"],
    ["visual failure",x=>{x.pairs[0].visual.horse_tack="fail"},"FAIL"],
    ["missing visual",x=>{delete x.pairs[0].visual.horse_tack},"BLOCKED"],
    ["wrong build",x=>{x.pairs[0].after.sha=sha},"BLOCKED"],
    ["duplicate",x=>{x.pairs.push(x.pairs[0])},"BLOCKED"],
    ["WD approval",x=>{x.wd4Approved=false},"BLOCKED"],
    ["owner approval",x=>{delete x.ownerApproval},"BLOCKED"],
    ["missing import",x=>{delete x.importEvidence},"BLOCKED"],
    ["NaN",x=>{x.pairs[0].after.fps=NaN},"BLOCKED"],
    ["slow fraction",x=>{x.pairs[0].after.slowFraction=.02},"FAIL"],
    ["crash",x=>{x.pairs[0].after.crashed=true},"FAIL"],
    ["stress device mismatch",x=>{x.stress[0].hardware="different"},"FAIL"]
  ];
  for(const [name,mutate,expected] of cases){const x=JSON.parse(JSON.stringify(r));mutate(x);const actual=evaluate(x).status;if(actual!==expected)throw Error(name+": "+actual+" != "+expected);}
  if(evaluate(null).status!=="BLOCKED")throw Error("null input");
  return cases.length+1;
}
console.log('Synthetic acceptance checks:', selfTest(evaluate));
