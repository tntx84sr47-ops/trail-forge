// Review only, f31c9d29087da427ea252f21ad1fac9bf3cb4efc: existing VillageDecor locations against Golden circles,
// synthetic reserve combinations reproduce sellableAmount, no live stock in Golden export.
// All relevant buildings considered, not the actual 3/6 near-LOD draw set.
// Run: node coord/replies/chatgpt/village-stock-decor-audit.mjs
import { readFileSync } from 'node:fs';
function audit(g){
 const obs=g.buildings.filter(b=>b.r>0), models={market:[5,4],warehouse:[5,4],hall:[6,4.8],workshop:[4.2,3.4]};
 const props=[];for(const b of obs.filter(b=>models[b.type])){const [w,d]=models[b.type],co=Math.cos(b.rot),si=Math.sin(b.rot);for(const [type,lx,lz,r] of [["barrel",w/2+.65,-d*.24,.32],["crate",-w/2-.65,-d*.30,Math.hypot(.3,.3)],["fence",0,-d/2-1,Math.hypot(.875,.06)],["lamp",w/2+.60,d/2+.50,.18]]){const x=b.x+co*lx+si*lz,z=b.z-si*lx+co*lz;const gap=Math.min(...obs.filter(o=>o!==b).map(o=>Math.hypot(x-o.x,z-o.z)-o.r-r));props.push({building:b.type,x:b.x,z:b.z,type,gap,keep:gap>=.35})}}
 const cases={n:0,incorrect:0,rawFalsePositive:0};function sellable(v,k){let reserve=k==="food"?Math.max(6,v.population*3):0;reserve+=Math.max(0,v.need-v.delivered);return Math.max(0,Math.floor(v.stock-reserve))}
 for(let stock of [0,.9,1,3,6,10,40,100])for(let pop of [0,4,12])for(let need of [0,5,20])for(let delivered of [0,3,20])for(let kind of ["food","goods"]){let v={stock,population:pop,need,delivered};let available=sellable(v,kind);let visible=available>0;cases.n++;if(visible!==(Math.floor(stock-(kind==="food"?Math.max(6,pop*3):0)-Math.max(0,need-delivered))>=1))cases.incorrect++;if(stock>0&&!visible)cases.rawFalsePositive++}
 return {props:props.length,overlap:props.filter(p=>p.gap<0).length,narrow:props.filter(p=>p.gap<.35).length,kept:props.filter(p=>p.keep).length,rejected:props.filter(p=>!p.keep),cases};
}
console.log(JSON.stringify(audit(JSON.parse(readFileSync(process.argv[2]??'godot/data/golden-v2-s42.json','utf8'))),null,2));
