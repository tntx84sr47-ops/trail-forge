// V10.20-ART matched tropical scene upgrade, offline. No relocation or runtime changes.
import {buildRegion,regionMesh,regionTrail,REGION_STYLE} from "./m35-regional-landscapes.mjs";
import {tropicalTree} from "./m35-tropical-tree.mjs";
export function tropicalSceneMesh(o){return o.kind==="tropical_buttress"?tropicalTree(o.meshSeed,o.lod):regionMesh(o);}
export function tropicalScene(seed=42,upgrade=true,cap=43000){
 const old=buildRegion("tropical",seed,cap,"standard"),objects=old.objects.map(o=>({...o})),rejected={trail:0,spacing:0,budget:0};let triangles=old.triangles,changed=0;
 if(upgrade)for(const o of objects.filter(o=>o.family==="tree").sort((a,b)=>a.z-b.z)){
  const m=tropicalTree(o.meshSeed,o.lod);let footprint=0,radius=0;
  for(let i=0;i<m.positions.length;i+=3){const r=Math.hypot(m.positions[i],m.positions[i+2])*o.scale;radius=Math.max(radius,r);if(m.positions[i+1]*o.scale<1.8)footprint=Math.max(footprint,r);}
  if((Math.abs(o.x-regionTrail("tropical",o.z))-REGION_STYLE.tropical.trailWidth*.65)/1.03<footprint+.06){rejected.trail++;continue;}
  if(objects.some(b=>b!==o&&b.family==="tree"&&Math.hypot(o.x-b.x,o.z-b.z)<1.2*(footprint+b.footprint)+.05)){rejected.spacing++;continue;}
  const t=m.indices.length/3;if(triangles+t-o.triangles>cap){rejected.budget++;continue;}
  triangles+=t-o.triangles;Object.assign(o,{kind:"tropical_buttress",footprint,radius,triangles:t});changed++;
 }
 return {...old,objects,triangles,changed,rejected};
}

// Re-author tree positions outward from the trail. Retain non-tree placements.
// Greedy bounded search: no claim of globally optimal placement or full mesh collision safety.
export function replantTropical(seed=42,cap=43000){
 const old=tropicalScene(seed,false,cap),objects=old.objects.filter(o=>o.family!=="tree").map(o=>({...o})),trees=[],failed=[];
 let triangles=objects.reduce((s,o)=>s+o.triangles,0);
 for(const o of old.objects.filter(o=>o.family==="tree").sort((a,b)=>a.z-b.z)){
  const m=tropicalTree(o.meshSeed,o.lod);let footprint=0,radius=0;
  for(let i=0;i<m.positions.length;i+=3){const r=Math.hypot(m.positions[i],m.positions[i+2])*o.scale;radius=Math.max(radius,r);if(m.positions[i+1]*o.scale<1.8)footprint=Math.max(footprint,r);}
  const sign=o.x<regionTrail("tropical",o.z)?-1:1,t=m.indices.length/3;
  if(triangles+t>cap){failed.push({seed:o.meshSeed,reason:"budget"});continue;}
  let placed=false;
  for(const dz of [0,1.5,-1.5,3,-3,4.5,-4.5]){if(placed)break;for(const dx of [0,1.25,2.5,3.75,5,6.25,7.5]){
   const z=o.z+dz,x=o.x+sign*dx;if(z<3||z>75||Math.abs(x)>22)continue;
   if((Math.abs(x-regionTrail("tropical",z))-REGION_STYLE.tropical.trailWidth*.65)/1.03<footprint+.06)continue;
   if(trees.some(b=>Math.hypot(x-b.x,z-b.z)<1.2*(footprint+b.footprint)+.05))continue;
   // Avoid solid lower obstacles by conservative disk; foliage may overlap.
   if(objects.some(b=>["rock","deadwood"].includes(b.family)&&Math.hypot(x-b.x,z-b.z)<footprint+b.footprint+.05))continue;
   trees.push({...o,x,z,kind:"tropical_buttress",footprint,radius,triangles:t,displacement:Math.hypot(dx,dz)});triangles+=t;placed=true;break;
  }}
  if(!placed)failed.push({seed:o.meshSeed,reason:"placement"});
 }
 return {...old,objects:[...trees,...objects],counts:{...old.counts,tree:trees.length},triangles,changed:trees.length,failed};
}
