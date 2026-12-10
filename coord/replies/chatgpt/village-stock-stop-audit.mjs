// Isolated 2D target checks on actual Golden export at f5028c077c9d99de9ef01f8556f2df52a9f0c2a8.
// 0.95 clearance = proposed .35 capsule radius + .6 arrival tolerance.
// No terrain/doors/nav simulation, warehouse-specific ledger, save or device acceptance.
// Run: node coord/replies/chatgpt/village-stock-stop-audit.mjs
import { readFileSync } from 'node:fs';
function audit(g){
 const v={center:{x:g.village.cx,z:g.village.cz},buildings:g.village.buildings.map((b,i)=>({...b,id:`golden${i}`,stage:"done"}))};
 function stops(v,wet){const obs=v.buildings.filter(b=>b.stage==="done"&&b.r>0),clear=(x,z)=>!wet?.(x,z)&&obs.every(b=>Math.hypot(x-b.x,z-b.z)>=b.r+.95);let a=[];for(const b of obs.filter(b=>b.type==="warehouse"))for(let i=0;i<16;i++){let angle=b.rot+i*Math.PI/8,r=b.r+1.25,x=b.x+Math.sin(angle)*r,z=b.z+Math.cos(angle)*r;if(clear(x,z))a.push({id:`stock:${b.id}:${i}`,x,z})}if(clear(v.center.x,v.center.z))a.push({id:"stock:center",...v.center});return a}
 const s=stops(v), warehouse=s.filter(x=>x.id!=="stock:center");
 function accept(stop,n,v,wet){const valid=stops(v,wet).find(x=>x.id===stop.id);return !!valid&&!wet?.(n.x,n.z)&&Math.hypot(n.x-valid.x,n.z-valid.z)<=.6}
 const counts={cases:0,correct:0};for(let stop of s){for(let d of [0,.2,.59,.61,1,5])for(let angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){const n={x:stop.x+Math.sin(angle)*d,z:stop.z+Math.cos(angle)*d};const result=accept(stop,n,v);counts.cases++;if(result===(d<=.6))counts.correct++}}
 let removed=0,wetReject=0;for(let stop of warehouse){let id=stop.id.split(":")[1];const changed={...v,buildings:v.buildings.filter(b=>b.id!==id)};if(!accept(stop,stop,changed))removed++;if(!accept(stop,stop,v,()=>true))wetReject++}
 return {warehouseStops:warehouse.length,byWarehouse:v.buildings.filter(b=>b.type==="warehouse").map(b=>({id:b.id,count:warehouse.filter(s=>s.id.startsWith(`stock:${b.id}:`)).length})),center:s.some(x=>x.id==="stock:center"),counts,removed,wetReject,allWet:stops(v,()=>true).length};
}
console.log(JSON.stringify(audit(JSON.parse(readFileSync(process.argv[2]??'godot/data/golden-v2-s42.json','utf8'))),null,2));
