// HIST-WORLD-EVOLUTION: isolated import counter continuity review. Source e552b75cd3696c30fa0ef5df8f9db0795d77f064.
// Candidate reconstructs live-ID lower bounds; cannot recover retired IDs from old export format.
const pins={
  "shared/villages/sim.ts": "a38ec95e0a4cc34269b83cce7a45ad1287820e4d",
  "shared/create-game.ts": "9effcf407e10c38614e8799fbc83a49b6905ae78",
  "shared/save.ts": "b9cf11e80c6045b27a4669d0592633932f463505",
  "shared/villages/seed.ts": "1825ebef4548c7a7a67a849dba0a8f6699c1b3bc",
  "shared/migrate/items-save-guard.ts": "0d44eb0f34305856845810d0fa3685737d86f993"
};
function makeVillageSeqs(npcCount,buildingCount) {
  return {
    npc: Math.max(500, npcCount + 10),
    build: Math.max(1000, buildingCount + 10),
    caravan: 1,
    raid: 1,
  };
}
const specs=[['npc','n'],['build','vb'],['caravan','cv'],['raid','rd']];
function idsOf(s,k){return k==='npc'?s.npcs.map(x=>x.id):k==='build'?[...s.villages.flatMap(v=>v.buildings.map(b=>b.id)),...s.builds.map(b=>b.uid)]:k==='caravan'?s.caravans.map(x=>x.id):s.raids.map(x=>x.id);}
function candidateLowerBound(s,previous){
 const out={...previous};
 for(const [k,prefix] of specs){
  for(const id of idsOf(s,k)){
   if(typeof id!=='string'||!id.startsWith(prefix))continue;
   const tail=id.slice(prefix.length);if(!/^(0|[1-9][0-9]*)$/.test(tail))continue;
   const n=Number(tail);
   if(!Number.isSafeInteger(n)||n>=Number.MAX_SAFE_INTEGER)throw Error('counter overflow: '+k);
   out[k]=Math.max(out[k],n+1);
  }
 }
 return out;
}
function fixture(n,b,c,r,gap){return {npcs:Array.from({length:n},(_,i)=>({id:'n'+(500+i*gap)})),villages:[{buildings:Array.from({length:b},(_,i)=>({id:'vb'+(1000+i*gap)}))}],builds:[],caravans:Array.from({length:c},(_,i)=>({id:'cv'+(1+i*gap)})),raids:Array.from({length:r},(_,i)=>({id:'rd'+(1+i*gap)}))};}
let cases=0,fail=0,legacyCollisions=0,candidateCollisions=0,per={npc:0,build:0,caravan:0,raid:0};
for(const n of [0,1,2,10,30])for(const b of [0,1,3,10])for(const c of [0,1,2,4])for(const r of [0,1,2])for(const gap of [1,3,20])for(const seedCount of [20,80]){
 const s=fixture(n,b,c,r,gap),legacy=makeVillageSeqs(seedCount,40),candidate=candidateLowerBound(s,legacy);cases++;
 for(const [k,p] of specs){const existing=idsOf(s,k);if(existing.includes(p+legacy[k])){legacyCollisions++;per[k]++;}if(existing.includes(p+candidate[k])){candidateCollisions++;fail++;}if(candidate[k]<legacy[k])fail++;if(candidateLowerBound(s,candidate)[k]!==candidate[k])fail++;}
}
const sample=fixture(2,2,1,1,20);sample.builds.push({uid:'vb3000'});sample.npcs.push({id:'n12x'},{id:'other'});const bound=candidateLowerBound(sample,makeVillageSeqs(40,40));if(bound.build!==3001||bound.npc!==521)fail++;
let overflowRejected=false;try{candidateLowerBound({...sample,npcs:[{id:'n9007199254740991'}]},makeVillageSeqs(0,0));}catch{overflowRejected=true;}if(!overflowRejected)fail++;
console.log(JSON.stringify({pins,cases,legacyCollisions,candidateCollisions,per,fail,bound,overflowRejected},null,2));if(fail&&typeof process!=='undefined')process.exitCode=1;
