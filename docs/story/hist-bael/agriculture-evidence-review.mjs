// HIST-AGRICULTURE isolated review. Not runtime, production balance, or an authenticated ledger.
// cropOdds and rollCrop are JS copies of the pinned TS bodies (non-null assertions removed).
// Actual source comparison verified at 6937ba9e853044da770150515bbf985536e2e8ef, crops.ts a9332569bbbad937c9cb1764acbe4110f2bfad12.
// Grain allocation works with illustrative same-unit normalized quantities, not recipes, real harvest yields or conversion ratios.
// Provenance labels, permission flags, approval and replay list must come from existing QA/authority, never client input.
// Run: node docs/story/hist-bael/agriculture-evidence-review.mjs
function cropOdds(s) {
  const x = Math.max(0, Math.min(1, s));
  const exc = 0.6 * x * x;
  const good = Math.min(1 - exc, 0.2 + 0.5 * x);
  return [Math.max(0, 1 - good - exc), good, exc];
}
function rollCrop(odds, u) {
  if (u < odds[0]) return 0;
  if (u < odds[0] + odds[1]) return 1;
  return 2;
}
export function reviewGrainAllocation(r) {
  const id=x=>typeof x==="string"&&x.trim().length>0, nat=x=>Number.isSafeInteger(x)&&x>=0;
  if(!r||r.scope!=="isolated-authoritative-capture"||!id(r.buildSha)||!id(r.actorId)||!id(r.cropId)||!id(r.plotId)||!id(r.receiptId)||!r.before||!r.after)return "BLOCKED";
  if(r.cropId!==r.before.cropId||r.cropId!==r.after.cropId||r.plotId!==r.before.plotId||r.plotId!==r.after.plotId||r.actorId!==r.before.actorId||r.actorId!==r.after.actorId)return "REJECT";
  if(r.lifecycle!=="annual"||r.authorityResult!=="ok"||r.permissionVerified!==true||r.actualApprovedCropMapping!==true)return "REJECT";
  if(!Array.isArray(r.alreadySeen)||!r.alreadySeen.every(id))return "BLOCKED";
  if(r.alreadySeen.includes(r.receiptId))return "REPLAY";
  const b=r.before,a=r.after, fields=["harvestedStock","seedReserve","foodReserve","saleReserve","storageCapacity","cycle"];
  if(!fields.every(k=>nat(b[k])&&nat(a[k]))||!nat(r.yieldQty)||!nat(r.seedQty)||!nat(r.foodQty)||!nat(r.saleQty)||!nat(r.lossQty))return "BLOCKED";
  if(b.stage!=="ready"||a.stage!=="needs-seed"||a.cycle!==b.cycle+1||a.storageCapacity!==b.storageCapacity)return "REJECT";
  if(r.yieldQty===0)return "REJECT";
  const alloc=r.seedQty+r.foodQty+r.saleQty+r.lossQty;
  const beforeTotal=b.harvestedStock+b.seedReserve+b.foodReserve+b.saleReserve;
  const afterTotal=a.harvestedStock+a.seedReserve+a.foodReserve+a.saleReserve;
  if(![alloc,beforeTotal,afterTotal,b.harvestedStock+r.yieldQty,beforeTotal+r.yieldQty].every(Number.isSafeInteger))return "BLOCKED";
  if(alloc>r.yieldQty||b.harvestedStock+r.yieldQty-alloc!==a.harvestedStock||
     a.seedReserve-b.seedReserve!==r.seedQty||a.foodReserve-b.foodReserve!==r.foodQty||
     a.saleReserve-b.saleReserve!==r.saleQty||afterTotal!==beforeTotal+r.yieldQty-r.lossQty||
     beforeTotal>b.storageCapacity||afterTotal>a.storageCapacity)return "REJECT";
  return "CANDIDATE";
}
function runReviewFixtures(){
 const seed=()=>({scope:"isolated-authoritative-capture",buildSha:"synthetic-not-game",actorId:"worker",cropId:"design-grain",plotId:"plot-1",receiptId:"harvest-1",lifecycle:"annual",authorityResult:"ok",permissionVerified:true,actualApprovedCropMapping:true,alreadySeen:[],yieldQty:12,seedQty:3,foodQty:4,saleQty:2,lossQty:1,before:{actorId:"worker",cropId:"design-grain",plotId:"plot-1",stage:"ready",cycle:1,harvestedStock:2,seedReserve:1,foodReserve:1,saleReserve:0,storageCapacity:20},after:{actorId:"worker",cropId:"design-grain",plotId:"plot-1",stage:"needs-seed",cycle:2,harvestedStock:4,seedReserve:4,foodReserve:5,saleReserve:2,storageCapacity:20}});
 const cases=[
 ["valid partial allocation","CANDIDATE",r=>{}],["all allocated","CANDIDATE",r=>{r.saleQty+=2;r.after.saleReserve+=2;r.after.harvestedStock-=2;}],
 ["no loss","CANDIDATE",r=>{r.lossQty=0;r.after.harvestedStock++;}],["nothing allocated","CANDIDATE",r=>{r.seedQty=r.foodQty=r.saleQty=r.lossQty=0;r.after.harvestedStock=14;r.after.seedReserve=1;r.after.foodReserve=1;r.after.saleReserve=0;}],
 ["replay","REPLAY",r=>{r.alreadySeen.push(r.receiptId);}],["no permissions","REJECT",r=>{r.permissionVerified=false;}],["mapping unapproved","REJECT",r=>{r.actualApprovedCropMapping=false;}],
 ["invalid authority","REJECT",r=>{r.authorityResult="far";}],["wrong actor","REJECT",r=>{r.after.actorId="other";}],["wrong plot","REJECT",r=>{r.after.plotId="p2";}],
 ["wrong crop","REJECT",r=>{r.before.cropId="other";}],["not ripe","REJECT",r=>{r.before.stage="growing";}],["auto regrow annual","REJECT",r=>{r.after.stage="growing";}],
 ["duplicate cycle","REJECT",r=>{r.after.cycle=1;}],["perennial wrong path","REJECT",r=>{r.lifecycle="perennial";}],["overallocated","REJECT",r=>{r.foodQty=13;}],
 ["seed minted","REJECT",r=>{r.after.seedReserve++;}],["food vanished","REJECT",r=>{r.after.foodReserve--; }],["sale duplicated","REJECT",r=>{r.after.saleReserve++;}],
 ["capacity exceeded","REJECT",r=>{r.before.storageCapacity=r.after.storageCapacity=10;}],["capacity changed","REJECT",r=>{r.after.storageCapacity++;}],
 ["invalid source","BLOCKED",r=>{r.scope="client-toast";}],["missing receipt","BLOCKED",r=>{r.receiptId="";}],["missing snapshot","BLOCKED",r=>{delete r.after;}],
 ["negative amount","BLOCKED",r=>{r.foodQty=-1;}],["fractional amount","BLOCKED",r=>{r.seedQty=1.5;}],["unsafe amount","BLOCKED",r=>{r.yieldQty=Number.MAX_SAFE_INTEGER+1;}],
 ["missing replay list","BLOCKED",r=>{delete r.alreadySeen;}],["zero harvest","REJECT",r=>{r.yieldQty=0;}],["sum overflow","BLOCKED",r=>{r.before.harvestedStock=Number.MAX_SAFE_INTEGER;}]
 ];
 const receipts=cases.map(([name,expected,edit])=>{const r=seed();edit(r);const snapshot=JSON.stringify(r);const actual=reviewGrainAllocation(r);return {name,expected,actual,pass:actual===expected&&JSON.stringify(r)===snapshot};});
 let oddsPass=0,oddsTotal=0,prevExc=-1,prevBetter=-1;const check=x=>{oddsTotal++;if(x)oddsPass++;};
 for(let i=0;i<=1000;i++){const s=i/1000,o=cropOdds(s);check(o.every(n=>Number.isFinite(n)&&n>=0&&n<=1));check(Math.abs(o.reduce((a,b)=>a+b,0)-1)<1e-12);check(o[2]>=prevExc-1e-12);check(o[1]+o[2]>=prevBetter-1e-12);prevExc=o[2];prevBetter=o[1]+o[2];check(rollCrop(o,0)===(o[0]>0?0:o[1]>0?1:2));check(rollCrop(o,o[0])===(o[1]>0?1:2));check(rollCrop(o,o[0]+o[1])===2);}
 return {receipts,oddsPass,oddsTotal};
}
const result=runReviewFixtures();
for(const r of result.receipts)console.log(r.pass?"PASS":"FAIL",r.name,r.actual);
console.log(result.receipts.filter(x=>x.pass).length+"/"+result.receipts.length+" synthetic receipt cases");
console.log(result.oddsPass+"/"+result.oddsTotal+" copied legacy crop probability assertions");
if(result.receipts.some(r=>!r.pass)||result.oddsPass!==result.oddsTotal)process.exitCode=1;
