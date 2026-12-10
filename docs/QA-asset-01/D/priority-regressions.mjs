// Run from any directory: node path/to/docs/QA-asset-01/D/priority-regressions.mjs
// Historical baseline witnesses only: successful script means reproduction matched,
// NOT that the underlying defect has been fixed. Exact pinned git objects required.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const scripts=[
 ["D18/D19 baseline","hero-lod-replay.mjs"],
 ["D18 candidate refinement","hero-lod-refinement-replay.mjs"],
 ["D25 dispatch","rig-batch-class-replay.mjs"],
 ["D27 selection","build-selection-replay.mjs"],
 ["D32/D33 callback","vegetation-shadow-replay.mjs"],
 ["D32/D33 full CPU cycle","vegetation-cycle-replay.mjs"]
];
const root=fileURLToPath(new URL("../../../",import.meta.url));
const results=[];
for(const [id,file] of scripts){
 const path=fileURLToPath(new URL(file,import.meta.url));
 const r=spawnSync(process.execPath,[path],{cwd:root,encoding:"utf8",timeout:120000,maxBuffer:4*1024*1024});
 let data=null;try{data=JSON.parse(r.stdout??"")}catch{}
 results.push({id,file,status:r.status===0?"BASELINE_WITNESS_MATCHED":"REPLAY_ERROR_OR_BLOCKED",exit:r.status,signal:r.signal,data,stderr:(r.stderr??"").slice(0,4000),error:r.error?.message});
}
const ok=results.every(r=>r.status==="BASELINE_WITNESS_MATCHED");
console.log(JSON.stringify({ok,scope:"historical source reproduction, not candidate branch acceptance or device test",results},null,2));
process.exitCode=ok?0:1;
