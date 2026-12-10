import assert from 'node:assert/strict';
import {obliqueMaterialPair} from './oblique-material-review.mjs';
const plane=(y,col)=>({p:[-2,y,-2,-2,y,2,2,y,-2,2,y,2],norm:[0,1,0,0,1,0,0,1,0,0,1,0],indices:[0,1,2,2,1,3],col:Array.from({length:4},()=>col).flat(),depth:[.5,.5,.5,.5],roughness:[.22,.22,.22,.22],foam:[0,0,0,0]});
const land=plane(0,[.2,.3,.1]),lake=plane(.5,[.1,.3,.3]),empty={p:[],indices:[]},wet={lake,rivers:empty};
const light={sky:1,skyColor:[1,1,1],sun:1,sunColor:[1,1,1],sunDirection:[0,1,0],moon:0,moonColor:[1,1,1],moonDirection:[0,1,0],exposureGain:1,horizonColor:[.2,.2,.2]};
let checks=0;const ok=v=>{checks++;assert.ok(v,'oblique '+checks)};
for(const elevation of [90,65,35,18]){
 const opts={target:[0,.5,0],azimuth:35,elevation,widthM:8,width:64,height:64},a=obliqueMaterialPair(land,wet,land.col,land.col,wet,light,opts);
 ok(a.stats.waterPixels>0);ok(a.stats.coverageDifferences===0);ok(a.stats.changedWater===0&&a.stats.changedDry===0);
 const b=obliqueMaterialPair(land,wet,land.col,land.col,{lake:{...lake,col:lake.col.map(x=>x*.6)},rivers:empty},light,opts);
 ok(b.stats.coverageDifferences===0);ok(b.stats.changedWater===b.stats.waterPixels&&b.stats.changedDry===0);
}
console.log(JSON.stringify({checks}));
