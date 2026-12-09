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
