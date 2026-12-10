// Review-only station selection audit on the actual recipe catalogue at f5028c077c9d99de9ef01f8556f2df52a9f0c2a8.
// Source: workshop-art-live.ts, shared/hints.ts STATION_BUILDS.
// Old reproduction covers nearest-station activity selection, not workpiece fallback.
// No renderer, actual queue, device or performance measurements.
// Run: node coord/replies/chatgpt/workshop-station-visual-audit.mjs
import { readFileSync } from 'node:fs';
function audit(recipes){
 const ids={none:[],campfire:["campfire"],workbench:["workbench","workbench_2","workbench_3"],workbench_2:["workbench_2","workbench_3"],furnace:["furnace"]};
 const arrangements=[["campfire","workbench","furnace"],["campfire","furnace","workbench"],["workbench","campfire","furnace"],["workbench","furnace","campfire"],["furnace","workbench","campfire"],["furnace","campfire","workbench"]];
 const old=(s)=>s.filter(q=>q.done).sort((a,b)=>a.d-b.d).find(q=>q.d<7)?.uid??null;
 const choose=(s,r)=>s.filter(q=>q.done&&q.lod===0&&q.d<7&&ids[r.meta?.station??"none"]?.includes(q.id)).sort((a,b)=>a.d-b.d||a.uid.localeCompare(b.uid))[0]?.uid??null;
 let total=0,badOld=0,badNew=0,by={};for(const r of recipes){let kind=r.meta?.station??"none",b=by[kind]??={cases:0,oldWrong:0,newWrong:0};for(const order of arrangements){const s=order.map((id,i)=>({id,uid:id,d:i+2,done:true,lod:0}));const expected=kind==="none"?null:s.find(q=>ids[kind]?.includes(q.id))?.uid??null;let a=old(s),n=choose(s,r);total++;b.cases++;if(a!==expected){badOld++;b.oldWrong++}if(n!==expected){badNew++;b.newWrong++}}}
 let special=[];for(let kind of ["campfire","workbench","furnace"]){const r={meta:{station:kind}};const s=[{id:kind,uid:"unfinished",d:1,done:false,lod:0},{id:kind,uid:"far-lod",d:2,done:true,lod:1},{id:kind,uid:"working",d:3,done:true,lod:0}];special.push({kind,old:old(s),candidate:choose(s,r),onlyUnavailable:choose(s.slice(0,2),r),outOfRange:choose([{...s[2],d:7}],r),ties:choose([{...s[2],uid:"b"},{...s[2],uid:"a"}],r)})}return {total,badOld,badNew,by,special}
}
console.log(JSON.stringify(audit(JSON.parse(readFileSync(process.argv[2]??'data/recipes.json','utf8'))),null,2));
