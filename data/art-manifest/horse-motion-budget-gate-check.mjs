import {evaluateMotionBudget} from './horse-motion-budget-gate.mjs';
function testBudgetGate(gate){
 const opts={slopes:[.18],rates:[120],schedules:[0]},g={peakCalls:256,peakLegs:1536},p={n:241,rejected:0,locked:0,peak:.03,energy:.1,accel:500,fixedGeo:g,renderGeo:g},row={schedule:0,slope:.18,rates:{120:p},baseline:{120:{...p}},poseDelta:0,anchorDelta:0,lodDelta:0};
 let tests=0;function check(rows,ok){if(gate(rows,opts).pass!==ok)throw Error('gate assertion');tests++;}
 check([row],true);check([],false);check([row,row],false);check([{...row,slope:.09}],false);check([{...row,rates:{}}],false);
 for(const patch of [{peak:.031},{energy:.10001},{accel:501},{energy:NaN},{n:240},{rejected:1},{locked:.001},{fixedGeo:{...g,peakCalls:257}},{renderGeo:{...g,peakLegs:1537}}])check([{...row,rates:{120:{...p,...patch}}}],false);
 for(const key of ['poseDelta','anchorDelta','lodDelta'])check([{...row,[key]:.001}],false);
 check([{...row,rates:{120:{...p,energy:.09}}}],true);
 return {tests};
}
console.log(JSON.stringify(testBudgetGate(evaluateMotionBudget)));
