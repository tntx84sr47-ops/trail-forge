// Isolated static market street study; no runtime or navigation authority.
function buildStreet(stock,arch){
 const slots=[
  {id:"fruit",layout:"morning",x:-3.7,z:-2.85,yaw:.045},
  {id:"grain",layout:"mixed",x:0,z:-2.85,yaw:-.055},
  {id:"orchard",layout:"closing-lean",x:3.7,z:-2.85,yaw:.035},
  {id:"produce",layout:"closing-open",x:-3.7,z:2.85,yaw:Math.PI-.065},
  {id:"harvest",layout:"morning",x:0,z:2.85,yaw:Math.PI+.045},
  {id:"basket",layout:"closing-lean",x:3.7,z:2.85,yaw:Math.PI-.045}
 ];
 function transform(q,x,z,yaw){return [x+Math.cos(yaw)*q[0]+Math.sin(yaw)*q[2],q[1],z-Math.sin(yaw)*q[0]+Math.cos(yaw)*q[2]]}
 function bounds(b,x,z,yaw){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let X of [b.min[0],b.max[0]])for(let Y of [b.min[1],b.max[1]])for(let Z of [b.min[2],b.max[2]]){let q=transform([X,Y,Z],x,z,yaw);for(let k=0;k<3;k++){min[k]=Math.min(min[k],q[k]);max[k]=Math.max(max[k],q[k])}}return {min,max}}
 function union(items){return {min:[0,1,2].map(k=>Math.min(...items.map(a=>a.bounds.min[k]))),max:[0,1,2].map(k=>Math.max(...items.map(a=>a.bounds.max[k])))}}
 return ["all-far","hero-near"].map(profile=>{
  const groups=slots.map(slot=>{
   const lod=profile==="hero-near"&&slot.id==="harvest"?0:1;
   const layout=[...stock[lod],...arch[lod]].find(v=>v.id===slot.layout);if(!layout)throw Error("missing layout");
   const local=JSON.parse(JSON.stringify(layout.placed));
   // Increase rail clearance for this specific open counter while preserving support.
   if(slot.layout==="closing-open"){let p=local.find(q=>q.asset.startsWith("grain-sack-half"));p.position[2]+=.055;p.bounds.min[2]+=.055;p.bounds.max[2]+=.055;if(p.bounds.min[2]<-.42||p.bounds.max[2]>.559)throw Error("rail clearance");for(let q of local.slice(1))if(q!==p&&q.position[1]===.9&&[0,2].every(k=>q.bounds.min[k]<p.bounds.max[k]&&p.bounds.min[k]<q.bounds.max[k]))throw Error("local overlap")}
   const placed=local.map(p=>({...p,id:slot.id+"-"+p.id,position:transform(p.position,slot.x,slot.z,slot.yaw),yawRadians:p.yawRadians+slot.yaw,bounds:bounds(p.bounds,slot.x,slot.z,slot.yaw)}));
   return {id:slot.id,lod,layout:slot.layout,origin:[slot.x,0,slot.z],yawRadians:slot.yaw,placed,bounds:union(placed),triangles:placed.reduce((s,p)=>s+p.triangles,0),primitives:placed.reduce((s,p)=>s+p.primitives,0)};
  });
  let pairChecks=0,minGap=Infinity;
  for(let i=0;i<groups.length;i++)for(let j=0;j<i;j++){const a=groups[i].bounds,b=groups[j].bounds,dx=Math.max(a.min[0]-b.max[0],b.min[0]-a.max[0]),dz=Math.max(a.min[2]-b.max[2],b.min[2]-a.max[2]);if(dx<=0&&dz<=0)throw Error("group overlap");minGap=Math.min(minGap,Math.max(dx,dz));pairChecks++}
  const south=Math.max(...groups.filter(g=>g.origin[2]<0).map(g=>g.bounds.max[2])),north=Math.min(...groups.filter(g=>g.origin[2]>0).map(g=>g.bounds.min[2])),corridor=north-south;
  if(corridor<3.5||minGap<.55)throw Error("clearance");
  const placed=groups.flatMap(g=>g.placed),triangles=placed.reduce((s,p)=>s+p.triangles,0),primitives=placed.reduce((s,p)=>s+p.primitives,0);
  if(triangles>(profile==="all-far"?42000:72000))throw Error("study budget");
  return {id:profile,visualOnly:true,groups:groups.map(({placed,...g})=>g),placed,bounds:union(placed),triangles,primitives,audit:{pairChecks,minGroupGapMeters:minGap,centralCorridorMeters:corridor,corridorZ:[south,north],openRailShiftMeters:.055,scope:"conservative transformed AABBs; no navmesh or dynamic collision"}};
 });
}
import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));const stock=[0,1].map(l=>read('market-layout-lod'+l+'.json')),arch=[0,1].map(l=>read('market-architecture-lod'+l+'.json'));writeFileSync(new URL('market-street.json',import.meta.url),JSON.stringify(buildStreet(stock,arch),null,2)+'\n');
