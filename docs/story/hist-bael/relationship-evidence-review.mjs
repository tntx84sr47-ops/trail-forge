// Review only, no game import or writes. Run node docs/story/hist-bael/relationship-evidence-review.mjs
const ids=["BAEL-N001","BAEL-N002","BAEL-N003","BAEL-N004","BAEL-N005","BAEL-N006","BAEL-N007","BAEL-N008","BAEL-N009","BAEL-N010","BAEL-N011","BAEL-N012","BAEL-N013","BAEL-N014","BAEL-N015","BAEL-N016","BAEL-N017","BAEL-N018","BAEL-N019","BAEL-N020"];
const kinds=["aid","contract-fulfilled","contract-disputed","fair-contest","training-completed","meeting"];
export function reviewMemoryEvidence(input, knownNPCs, knownReceiptIds) {
  const r=input;
  const id=v=>typeof v==="string"&&v.trim().length>0;
  if(!r||r.scope!=="isolated-authoritative-capture"||!id(r.buildSha)||!id(r.receiptId)||!id(r.actorId)||!id(r.npcId)||!id(r.subjectActorId)||!id(r.subjectNpcId)||!Number.isSafeInteger(r.simTick)||r.simTick<0) return "BLOCKED";
  if(r.actorId!==r.subjectActorId||r.npcId!==r.subjectNpcId||!knownNPCs.includes(r.npcId)||r.actorId===r.npcId||!kinds.includes(r.kind)||r.committed!==true) return "REJECT";
  if(knownReceiptIds.includes(r.receiptId))return "REPLAY";
  if(r.npcPresence!=="present"&&r.npcPresence!=="away")return "BLOCKED";
  if(r.knowledge!=="direct-witness"&&r.knowledge!=="verified-message")return "DEFER";
  return "CANDIDATE";
}
function fixtures(check) {
 const baseline={scope:"isolated-authoritative-capture",buildSha:"synthetic-not-build",receiptId:"r1",actorId:"hero",npcId:"BAEL-N002",subjectActorId:"hero",subjectNpcId:"BAEL-N002",simTick:12,kind:"contract-fulfilled",committed:true,npcPresence:"present",knowledge:"direct-witness"};
 const cases=[["valid","CANDIDATE",{},[]],["away verified message","CANDIDATE",{npcPresence:"away",knowledge:"verified-message"},[]],["unverified rumor","DEFER",{knowledge:"rumor"},[]],["no knowledge","DEFER",{knowledge:"unknown"},[]],["replay","REPLAY",{},["r1"]],["client toast","BLOCKED",{scope:"client-toast"},[]],["missing receipt","BLOCKED",{receiptId:""},[]],["wrong actor","REJECT",{subjectActorId:"other"},[]],["wrong NPC","REJECT",{subjectNpcId:"BAEL-N001"},[]],["unknown NPC","REJECT",{npcId:"unknown",subjectNpcId:"unknown"},[]],["self","REJECT",{actorId:"BAEL-N002",subjectActorId:"BAEL-N002"},[]],["not committed","REJECT",{committed:false},[]],["unknown kind","REJECT",{kind:"gift-spam"},[]],["unknown presence","BLOCKED",{npcPresence:"unknown"},[]],["dead not assumed available","BLOCKED",{npcPresence:"dead"},[]],["negative time","BLOCKED",{simTick:-1},[]],["nan time","BLOCKED",{simTick:NaN},[]],["unsafe time","BLOCKED",{simTick:Number.MAX_SAFE_INTEGER+1},[]],["missing build","BLOCKED",{buildSha:""},[]],["other receipt","CANDIDATE",{receiptId:"r2"},["r1"]]];
 return cases.map(([name,expected,delta,seen])=>{const input={...baseline,...delta};const snapshot=JSON.stringify(input),seenSnapshot=JSON.stringify(seen);const actual=check(input,ids,seen);return {name,expected,actual,pass:actual===expected&&JSON.stringify(input)===snapshot&&JSON.stringify(seen)===seenSnapshot}});
}
const results=fixtures(reviewMemoryEvidence);
for(const r of results) console.log(r.pass?"PASS":"FAIL",r.name,r.actual);
console.log(results.filter(r=>r.pass).length+"/"+results.length+" synthetic cases");
if(results.some(r=>!r.pass))process.exitCode=1;
