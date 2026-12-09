import assert from 'node:assert/strict';
import {createWaterSampler,shorelineFoam} from './water-interaction-sampler.mjs';
export function testInteractions(){
 let checks=0;const ok=x=>{checks++;assert.ok(x,'interaction assertion '+checks)},close=(a,b)=>ok(Math.abs(a-b)<1e-9);
 const lake={p:[0,2.03,0,0,2.03,2,2,2.03,0],depth:[.1,.3,.5],flow:[0,0,0,0,0,0]},rivers={p:[],depth:[],flow:[]};
 for(const cell of [.5,2,4]){
  const s=createWaterSampler({lake,rivers},{cell}),a=s(.5,.5);
  close(a.surface,2);close(a.depth,.25);close(a.ground,1.75);
  ok(s(3,3)===null);ok(s(1,1)!==null);ok(s(-.1,0)===null);
 }
 for(let i=0;i<300;i++){const p={x:i*.13,z:-i*.41,time:i*.1,depth:.05+(i%40)*.01,flowMagnitude:(i%11)*.1,rain:.5,footprint:.02},a=shorelineFoam(p);
  ok(a.coverage>=0&&a.coverage<=1);ok(a.texture>=0&&a.texture<=1);ok(p.depth<.35||a.coverage===0);
  const far=shorelineFoam({...p,footprint:1});close(far.texture,.5);ok(a.coverage===shorelineFoam(p).coverage);
 }
 return {checks};
}
console.log(JSON.stringify(testInteractions()));
