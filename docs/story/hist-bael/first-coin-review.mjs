// HIST-BAEL review-only evidence checker. No game imports or state mutations.
 // Source audit: 60996ba8dde7e38a43aded51b7fb6a4cc8ae1749; shared/contracts.ts 3bc5af3c8f63fd28b3393a0b971247d29190039e;
 // shared/quests.ts 66406076bcaf5b90536d1c69c625ad17d8a02baf.
 // This checker is NOT a transaction authority or a quest signal, and cannot authenticate snapshots.
 // Input must be captured by the existing authorized QA harness around a single plain-item woDeliver.
 // For a completed removed order the QA capture may reconstruct terminal filled/escrow values
 // from the trusted result and before/after ledger; document that normalization explicitly.
 // Synthetic fixture source markers below are test inputs only, not evidence of an actual build.
 // Run locally: node docs/story/hist-bael/first-coin-review.mjs
 export function checkFirstCoinEvidence(r) {
  const fail = reason => ({status:"FAIL",reason});
  const blocked = reason => ({status:"BLOCKED",reason});
  const nat = v => Number.isSafeInteger(v) && v >= 0;
  const id = v => typeof v === "string" && v.trim().length > 0;
  if (!r || typeof r !== "object" || !r.before || !r.after) return blocked("missing snapshots");
  const {before:b,after:a} = r;
  if (r.scope !== "isolated-work-order-delivery" || r.source !== "authoritative-before-after-capture") return blocked("unsupported evidence source");
  if (!id(r.buildSha) || !id(r.txId) || !id(r.actorId) || !id(r.orderId) || !id(r.itemId)) return blocked("missing evidence identifiers");
  if (r.result !== "ok") return fail("delivery not successful");
  if (!id(b.payerId) || b.payerId === r.actorId || b.workerId !== r.actorId || a.workerId !== r.actorId || a.payerId !== b.payerId || b.orderId !== r.orderId || a.orderId !== r.orderId || b.itemId !== r.itemId || a.itemId !== r.itemId) return fail("actor/order/item mismatch");
  if (r.claimedBefore !== false || r.claimedAfter !== true) return fail("transaction claim not fresh and confirmed");
  const keys=["workerCoins","payerCoins","workerItemQty","payerBoxQty","filled","escrow","orderQty","unitPay"];
  if (!keys.every(k=>nat(b[k])&&nat(a[k]))) return blocked("invalid or missing numeric snapshots");
  if (typeof b.orderPresent !== "boolean" || typeof a.orderPresent !== "boolean") return blocked("order existence unknown");
  if (!nat(r.deliveredQty) || r.deliveredQty===0 || b.unitPay===0 || b.orderQty===0 || b.filled>=b.orderQty || !b.orderPresent) return fail("invalid starting order or quantity");
  if (b.workerCoins!==0) return fail("first-coin fixture must start at zero");
  if (b.unitPay!==a.unitPay || b.orderQty!==a.orderQty || a.filled!==b.filled+r.deliveredQty || a.filled>b.orderQty) return fail("order mismatch");
  const pay=r.deliveredQty*b.unitPay;
  if (!Number.isSafeInteger(pay) || !Number.isSafeInteger(b.orderQty*b.unitPay) || b.escrow!==(b.orderQty-b.filled)*b.unitPay || a.escrow!==(a.orderQty-a.filled)*a.unitPay) return fail("invalid funded escrow");
  if (a.workerCoins-b.workerCoins!==pay || b.escrow-a.escrow!==pay || a.payerCoins!==b.payerCoins) return fail("coin conservation mismatch");
  if (b.workerItemQty-a.workerItemQty!==r.deliveredQty || a.payerBoxQty-b.payerBoxQty!==r.deliveredQty) return fail("item conservation mismatch");
  if (a.orderPresent!==(a.filled<a.orderQty)) return fail("order completion mismatch");
  return {status:"PASS",paid:pay,actorId:r.actorId,orderId:r.orderId,txId:r.txId};
}
 function runReviewFixtures(check) {
  const fixture = () => ({scope:"isolated-work-order-delivery",source:"authoritative-before-after-capture",buildSha:"synthetic-fixture-not-build",txId:"worker.example.tx.1",actorId:"worker",orderId:"W1",itemId:"wood",result:"ok",claimedBefore:false,claimedAfter:true,deliveredQty:2,before:{payerId:"payer",workerId:"worker",orderId:"W1",itemId:"wood",workerCoins:0,payerCoins:20,workerItemQty:5,payerBoxQty:0,filled:0,escrow:9,orderQty:3,unitPay:3,orderPresent:true},after:{payerId:"payer",workerId:"worker",orderId:"W1",itemId:"wood",workerCoins:6,payerCoins:20,workerItemQty:3,payerBoxQty:2,filled:2,escrow:3,orderQty:3,unitPay:3,orderPresent:true}});
  const cases=[
    ["valid partial","PASS",()=>{}],
    ["valid complete","PASS",r=>{r.deliveredQty=3;r.after.workerCoins=9;r.after.workerItemQty=2;r.after.payerBoxQty=3;r.after.filled=3;r.after.escrow=0;r.after.orderPresent=false;}],
    ["toast only","BLOCKED",r=>{r.source="toast";}],
    ["missing snapshot","BLOCKED",r=>{delete r.before;}],
    ["missing tx","BLOCKED",r=>{delete r.txId;}],
    ["duplicate","FAIL",r=>{r.claimedBefore=true;}],
    ["claim absent","FAIL",r=>{r.claimedAfter=false;}],
    ["rejected delivery","FAIL",r=>{r.result="need";}],
    ["other worker","FAIL",r=>{r.after.workerId="other";}],
    ["self-payment","FAIL",r=>{r.before.payerId="worker";r.after.payerId="worker";}],
    ["wrong order","FAIL",r=>{r.after.orderId="W2";}],
    ["wrong item","FAIL",r=>{r.after.itemId="stone";}],
    ["zero quantity","FAIL",r=>{r.deliveredQty=0;}],
    ["already has coins","FAIL",r=>{r.before.workerCoins=1;r.after.workerCoins=7;}],
    ["extra quest coins","FAIL",r=>{r.after.workerCoins=7;}],
    ["payer debited twice","FAIL",r=>{r.after.payerCoins=14;}],
    ["escrow mismatch","FAIL",r=>{r.after.escrow=4;}],
    ["goods duplicated","FAIL",r=>{r.after.workerItemQty=5;}],
    ["goods missing from box","FAIL",r=>{r.after.payerBoxQty=0;}],
    ["order not removed","FAIL",r=>{r.deliveredQty=3;r.after.workerCoins=9;r.after.workerItemQty=2;r.after.payerBoxQty=3;r.after.filled=3;r.after.escrow=0;}],
    ["invalid number","BLOCKED",r=>{r.after.workerCoins=NaN;}],
    ["unsafe integer","BLOCKED",r=>{r.after.workerCoins=Number.MAX_SAFE_INTEGER+1;}],
    ["no order existence","BLOCKED",r=>{delete r.after.orderPresent;}]
  ];
  return cases.map(([name,expected,change])=>{const r=fixture();change(r);const before=JSON.stringify(r);const got=check(r);return {name,expected,actual:got.status,unchanged:JSON.stringify(r)===before,pass:got.status===expected&&JSON.stringify(r)===before};});
}
 const results = runReviewFixtures(checkFirstCoinEvidence);
 for (const row of results) console.log(`${row.pass ? "PASS" : "FAIL"} ${row.name}: expected=${row.expected} actual=${row.actual} unchanged=${row.unchanged}`);
 console.log(`${results.filter(r=>r.pass).length}/${results.length} synthetic fixture checks`);
 if (results.some(r=>!r.pass)) process.exitCode = 1;
