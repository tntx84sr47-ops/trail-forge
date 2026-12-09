import assert from 'node:assert/strict';
import {causticSample} from './water-caustics.mjs';
import {waveSample} from './water-wave-model.mjs';
import {alignWaterFx} from './water-fx-visual-align.mjs';
export function testCaustics(){
 let checks=0;const ok=x=>{checks++;assert.ok(x,'caustic assertion '+checks)},close=(a,b)=>ok(Math.abs(a-b)<1e-8);
 const p={x:20,z:10,depth:.7,time:1,wind:.7,heading:.3,quality:4,receiverValid:true,lighting:{sun:2,sunDirection:[.3,.9,.1]}};
 const flat=causticSample(p,()=>({dx:0,dz:0}));close(flat.gain,1);close(flat.determinant,1);
 for(const q of [{receiverValid:false},{depth:0},{depth:3},{quality:0},{lighting:{sun:0}},{footprint:.3}])ok(causticSample({...p,...q},waveSample).gain===1);
 let changed=0;
 for(let i=0;i<1000;i++){const s=causticSample({...p,x:i*.07,z:i*.12,time:i*.01,depth:.1+(i%25)*.1},waveSample);ok(Number.isFinite(s.gain)&&s.gain>=.5&&s.gain<=2.5);if(Math.abs(s.gain-1)>1e-5)changed++;}
 ok(changed>500);
 const m={positions:[0,2.018,0,0,2.018,1,1,2.018,0],alpha:[.3,.4,.5]},s=()=>({surface:2,depth:.8}),v=()=>({surface:2.1,depth:.9});
 const a=alignWaterFx(m,s,v);ok(a.stats.accepted===1);close(a.positions[1],2.148);close(a.stats.maxLiftM,.13);ok(a.alpha.join()===m.alpha.join());close(m.positions[1],2.018);
 for(const vv of [()=>null,()=>({surface:2.2,depth:.9}),()=>({surface:2,depth:.02}),(x,z)=>x===.5&&z===.5?null:v()])ok(alignWaterFx(m,s,vv).stats.rejected===1);
 return {checks,changed};
}
console.log(JSON.stringify(testCaustics()));
