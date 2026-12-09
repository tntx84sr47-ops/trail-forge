import assert from 'node:assert/strict';
import {junctionAudit} from './golden-water-junction.mjs';
const triangle=(y=0,dx=0)=>({p:[dx,y,0,dx+2,y,0,dx,y,2]});
const empty={p:[]};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
export function syntheticJunctionTests(){
 let a=junctionAudit({lake:triangle(),rivers:triangle()});close(a.lakeRiver.pairwiseAreaM2,2);close(a.lakeRiver.nearCoplanarPairwiseAreaM2,2);
 a=junctionAudit({lake:triangle(),rivers:triangle(.1)});close(a.lakeRiver.nearCoplanarPairwiseAreaM2,0);close(a.lakeRiver.maxAbsHeightGapM,.1);
 a=junctionAudit({lake:triangle(),rivers:triangle(0,2)});assert.equal(a.lakeRiver.overlapPairs,0);
 a=junctionAudit({lake:triangle(),rivers:triangle(0,1)});close(a.lakeRiver.pairwiseAreaM2,.5);
 a=junctionAudit({lake:empty,rivers:{p:[...triangle().p,...triangle().p]}});assert.equal(a.riverRiver.overlapPairs,1);
}
syntheticJunctionTests();
console.log('7 synthetic junction assertions passed');
