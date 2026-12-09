// V10.10-ART: authored 4.8m woodland-edge composition study.
// Offline synthetic scene only. Shared candidate pool and exact object budgets.
import {livingGroundMesh} from "./m35-living-ground.mjs";
import {fitLivingRoot} from "./m35-living-root-fit.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
export const PATCH=4.8;
export const COMPOSITION_COUNTS=Object.freeze({root:5,leaf:18,stone:12});
export const DENSE_COUNTS=Object.freeze({root:5,leaf:36,stone:20});
const sat=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=sat(x);return x*x*(3-2*x);};
function hash(x,z,s){let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1597334677);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
export function compositionSignals(x,z){
 if(![x,z].every(Number.isFinite))throw Error("invalid scene coordinate");
 const trailCenter=.18*Math.sin(z*1.4)+.18,trailDist=Math.abs(x-trailCenter);
 const wet=sm((z+.65)/2.65)*sm((x+.1)/1.7),shade=sm((-x+.45)/2.1);
 const roots= Math.max(Math.exp(-((x+1.5)**2+(z+.9)**2)/.85),Math.exp(-((x-1.38)**2+(z-1.15)**2)/.7));
 const rock=sm((x-.35)/1.5)*sm((.9-z)/1.7);
 return {trail:1-sm((trailDist-.31)/.38),moisture:wet,shade,roots,rock};
}
export function compositionTerrain(x,z){
 const h=.045*x+.03*z+.012*Math.sin(x*3)*Math.cos(z*2.7);
 const trailCenter=.18*Math.sin(z*1.4)+.18;
 // Lipschitz bound on distance to the curved forbidden trail strip.
 const clearance=(Math.abs(x-trailCenter)-.31)/Math.hypot(1,.252);
 const edge=PATCH/2-Math.max(Math.abs(x),Math.abs(z));
 return {height:h,blocked:clearance<0||edge<0,waterDepth:0,clearance:Math.min(clearance,edge)};
}
export function compositionWeights(x,z,mode="spatial"){
 if(!["spatial","uniform"].includes(mode))throw Error("invalid palette mode");
 if(mode==="uniform")return {weights:[.57,.24,.19],wet:.25};
 const s=compositionSignals(x,z),clay=.10+.80*s.trail,stone=(1-clay)*(.08+.50*s.rock),loam=1-clay-stone;
 return {weights:[loam,clay,stone],wet:.12+.82*s.moisture};
}
export function buildComposition(seed=42,mode="spatial",budget="matched"){
 if(!Number.isSafeInteger(seed)||!["uniform","spatial"].includes(mode)||!["matched","dense"].includes(budget))throw Error("invalid composition");
 const counts=budget==="dense"?DENSE_COUNTS:COMPOSITION_COUNTS;
 const pool=[];
 for(let iz=0;iz<16;iz++)for(let ix=0;ix<16;ix++){
  const x=(ix-7.5)*.29+(hash(ix,iz,seed+1)-.5)*.12,z=(iz-7.5)*.29+(hash(ix,iz,seed+2)-.5)*.12;
  pool.push({id:iz*16+ix,x,z,yaw:hash(ix,iz,seed+3)*2*Math.PI,meshSeed:seed+iz*16+ix,rank:hash(ix,iz,seed+4)});
 }
 const selected=[],used=new Set();
 for(const kind of ["root","stone","leaf"]){
  const score=p=>{
   if(mode==="uniform")return p.rank;
   const s=compositionSignals(p.x,p.z);
   const rootAffinity=selected.filter(o=>o.kind==="root").reduce((a,b)=>Math.max(a,Math.exp(-((p.x-b.x)**2+(p.z-b.z)**2)/.23)),0);
   return .24*p.rank+(kind==="root"?.76*s.roots:kind==="stone"?.76*s.rock:.42*s.shade+.18*s.moisture+.16*rootAffinity);
  };
  const ranked=pool.map(p=>({...p,score:score(p)})).sort((a,b)=>b.score-a.score||a.id-b.id);
  let count=0;
  for(const p of ranked){
   if(count===counts[kind])break;if(used.has(p.id))continue;
   // Identical per-kind geometry complexity and scale in both controls.
   const scale=kind==="root"?.75:kind==="stone"?.78:.85,lod=kind==="root"&&(budget==="matched"||count<2)?0:1;
   const m=kind==="stone"?groundCluster("stone_group",p.meshSeed,lod):livingGroundMesh(kind==="root"?"root_fan":"leaf_litter",p.meshSeed,lod);
   const sample=compositionTerrain(p.x,p.z);
   let radius=0,placement=null;
   if(kind==="root"){
    const f=fitLivingRoot({...p,id:String(p.id),scale,lod},compositionTerrain);
    if(!f.accepted)continue;radius=f.radius;placement=f;
   }else{
    for(let i=0;i<m.positions.length;i+=3)radius=Math.max(radius,Math.hypot(m.positions[i],m.positions[i+2])*scale);
    if(sample.blocked||sample.clearance<radius)continue;
   }
   // No same-kind footprint overlap. Cross-kind foliage may naturally overlap.
   if(selected.some(o=>o.kind===kind&&Math.hypot(o.x-p.x,o.z-p.z)<o.radius+radius+.025))continue;
   selected.push({...p,kind,scale,lod,radius,placement,triangles:m.indices.length/3,signals:compositionSignals(p.x,p.z)});used.add(p.id);count++;
  }
  if(count!==counts[kind])throw Error("incomplete matched object budget: "+kind);
 }
 return {mode,seed,budget,objects:selected,triangles:selected.reduce((s,p)=>s+p.triangles,0)};
}
export function compositionMetrics(scene){
 const roots=scene.objects.filter(o=>o.kind==="root"),stones=scene.objects.filter(o=>o.kind==="stone"),leaves=scene.objects.filter(o=>o.kind==="leaf");
 const mean=(a,f)=>a.reduce((s,o)=>s+f(o),0)/a.length;
 return {triangles:scene.triangles,objects:scene.objects.length,rootAffinity:mean(roots,o=>o.signals.roots),stoneAffinity:mean(stones,o=>o.signals.rock),leafShade:mean(leaves,o=>o.signals.shade),leafDistanceToRoot:mean(leaves,o=>Math.min(...roots.map(r=>Math.hypot(o.x-r.x,o.z-r.z)))),minimumClearanceMargin:Math.min(...scene.objects.map(o=>compositionTerrain(o.x,o.z).clearance-o.radius))};
}
