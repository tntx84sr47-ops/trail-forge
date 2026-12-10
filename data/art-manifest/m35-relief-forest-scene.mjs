// Independent offline forest edge detail; no collision or canonical terrain contract.
import {buildMixedForest} from "./m35-mixed-forest.mjs";
import {globalPlant} from "./m35-global-flora.mjs";
import {livingGroundMesh} from "./m35-living-ground.mjs";
import {trailCenter} from "./m35-forest-relief.mjs";
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function reliefForest(seed=42,enhanced=true){
 const base=buildMixedForest(seed,"mixed"),objects=base.objects.slice(),r=rng(seed),added=[];
 if(enhanced)for(let i=0;i<160;i++){
  const sign=i%2?1:-1,z=2.3+Math.floor(i/2)*.29+(r()-.5)*.18,x=trailCenter(z)+sign*(1.85+2.5*r()),kind=i%9===0?"root_fan":i%5===0?"broadleaf":"tussock",family=kind==="root_fan"?"root":"understory",meshSeed=seed+1000+i,scale=.72+.5*r(),lod=1,yaw=r()*Math.PI*2;
  const m=family==="root"?livingGroundMesh(kind,meshSeed,lod):globalPlant(kind,meshSeed,lod);
  let radius=0;for(let j=0;j<m.positions.length;j+=3)radius=Math.max(radius,Math.hypot(m.positions[j],m.positions[j+2])*scale);
  if((Math.abs(x-trailCenter(z))-.75)/Math.hypot(1,.65*.23)<radius+.05)continue;
  if(added.some(o=>Math.hypot(o.x-x,o.z-z)<(o.radius+radius)*.72))continue;
  const o={family,kind,x,z,scale,lod,yaw,meshSeed,radius,triangles:m.indices.length/3};objects.push(o);added.push(o);
 }
 return {objects,added:added.length,triangles:objects.reduce((s,o)=>s+o.triangles,0),mode:enhanced?"relief":"flat"};
}
