// V10.19-ART: independent artist-authored worldwide landscape studies, not WORLD biome definitions.
import {layeredTree} from "./m35-layered-crowns.mjs";
import {globalPlant} from "./m35-global-flora.mjs";
import {deadwoodMesh} from "./m35-deadwood.mjs";
import {groundCluster} from "./m35-ground-cluster.mjs";
export const REGIONS=["tropical","boreal","savanna","temperate"];
export const REGION_STYLE={
 tropical:{trees:["oak","oak","oak"],plants:["fan_palm","broadleaf","broadleaf"],season:"summer",treeCount:23,plantCount:150,rocks:10,deadwood:3,ground:"forest_loam",trail:"trail_clay",fog:[.18,.27,.18],sky:[.38,.53,.48],fogRate:.026,light:[-.4,.85,-.35],groundTint:[.75,.92,.68],cover:[.065,.19,.035],trailWidth:1.05},
 boreal:{trees:["spruce","spruce","spruce","birch"],plants:["conifer_sapling","heather","tussock"],season:"summer",treeCount:29,plantCount:90,rocks:28,deadwood:5,ground:"mossy_stone",trail:"river_gravel",fog:[.27,.34,.36],sky:[.48,.59,.66],fogRate:.019,light:[-.58,.58,-.52],groundTint:[.78,.88,.79],cover:[.055,.135,.042],trailWidth:1.0},
 savanna:{trees:["acacia"],plants:["tussock","tussock","tussock"],season:"summer",treeCount:7,plantCount:180,rocks:12,deadwood:1,ground:"coastal_sand",trail:"trail_clay",fog:[.48,.40,.25],sky:[.58,.70,.77],fogRate:.007,light:[-.73,.46,-.40],groundTint:[1.32,1.12,.76],cover:[.29,.23,.065],trailWidth:1.25},
 temperate:{trees:["oak","birch","oak","birch"],plants:["heather","broadleaf","tussock"],season:"autumn",treeCount:20,plantCount:120,rocks:18,deadwood:4,ground:"forest_loam",trail:"trail_clay",fog:[.29,.30,.21],sky:[.53,.62,.65],fogRate:.013,light:[-.65,.60,-.40],groundTint:[1.15,.88,.58],cover:[.22,.092,.025],trailWidth:1.1}
};
const sat=x=>Math.max(0,Math.min(1,x)),sm=x=>{x=sat(x);return x*x*(3-2*x);};
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function style(id){if(!Object.hasOwn(REGION_STYLE,id))throw Error("invalid region");return REGION_STYLE[id];}
export function regionTrail(id,z){style(id);return id==="savanna"?.9*Math.sin(z*.085):id==="boreal"?1.1*Math.sin(z*.17):.65*Math.sin(z*.23);}
export function regionHeight(id,x,z){
 style(id);
 if(id==="tropical")return .42*Math.sin(x*.37)*Math.cos(z*.25)+.24*Math.sin(z*.33)+.13*Math.sin(x*.8+z*.5);
 if(id==="boreal")return .65*Math.sin(x*.24)*Math.cos(z*.18)+.46*Math.sin(z*.23)+.17*Math.sin(x*.73-z*.5);
 if(id==="savanna")return .48*Math.sin(x*.12)*Math.cos(z*.09)+.37*Math.sin(z*.11)+.07*Math.sin(x*.7+z*.55);
 return .34*Math.sin(x*.42)*Math.cos(z*.28)+.29*Math.sin(z*.37)+.14*Math.sin(x*.75-z*.4);
}
export function regionNormal(id,x,z){const e=.01,a=(regionHeight(id,x+e,z)-regionHeight(id,x-e,z))/(2*e),b=(regionHeight(id,x,z+e)-regionHeight(id,x,z-e))/(2*e),l=Math.hypot(a,1,b);return [-a/l,1/l,-b/l];}
export function regionRay(id,o,d,limit=100){
 style(id);if(![...o,...d,limit].every(Number.isFinite)||Math.hypot(...d)<1e-9||limit<=0)throw Error("invalid ray");
 const speed=Math.abs(d[1])+.85*Math.hypot(d[0],d[2]);let t=0;
 for(let i=0;i<240;i++){const p=o.map((v,k)=>v+t*d[k]),gap=p[1]-regionHeight(id,p[0],p[2]);if(gap<=.001)return {p,t,gap};t+=gap/speed;if(t>limit)return null;}return null;
}
export function regionFloor(id,x,z){
 const p=style(id),trail=1-sm((Math.abs(x-regionTrail(id,z))-p.trailWidth*.65)/(p.trailWidth*.8)),macro=.5+.25*Math.sin(x*2.1+Math.cos(z*2.7))+.25*Math.sin(z*1.6+x*.9),cover=(1-trail)*sm((macro-.25)/.65)*(id==="savanna"?.45:.78);
 return {trail,cover};
}
export function regionMesh(o){
 return o.family==="tree"?layeredTree(o.kind,o.meshSeed,o.lod,o.season):o.family==="deadwood"?deadwoodMesh(o.kind,o.meshSeed,o.lod):o.family==="rock"?groundCluster("stone_group",o.meshSeed,o.lod):globalPlant(o.kind,o.meshSeed,o.lod);
}
export function buildRegion(id,seed=42,cap=43000,layout="standard"){
 const p=style(id);if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(cap)||cap<0||!["standard","foreground"].includes(layout))throw Error("invalid region budget");
 const r=rng(seed),objects=[],counts={tree:0,understory:0,rock:0,deadwood:0};let triangles=0,serial=0;
 function add(family,kind,x,z,scale,lod){
  const meshSeed=seed+100+serial++*31,yaw=r()*Math.PI*2,o={family,kind,x,z,scale,lod,meshSeed,yaw,season:p.season},m=regionMesh(o);
  let radius=0,footprint=0;for(let j=0;j<m.positions.length;j+=3){const rr=Math.hypot(m.positions[j],m.positions[j+2])*scale;radius=Math.max(radius,rr);if(family!=="tree"||m.positions[j+1]*scale<1.8)footprint=Math.max(footprint,rr);}
  if(family!=="tree")footprint=radius;
  if((Math.abs(x-regionTrail(id,z))-p.trailWidth*.65)/1.03<footprint+.06)return false;
  if(objects.some(q=>q.family===family&&Math.hypot(x-q.x,z-q.z)<(q.footprint+footprint)*(family==="tree"?1.2:.72)+.05))return false;
  if(triangles+m.indices.length/3>cap)return false;
  objects.push({...o,footprint,radius,triangles:m.indices.length/3});triangles+=m.indices.length/3;counts[family]++;return true;
 }
 // Each region has a distinct canopy distribution; savanna deliberately leaves open sky.
 for(let i=0;i<p.treeCount*5&&counts.tree<p.treeCount;i++){
  const side=i%2?1:-1,z=id==="savanna"?8+r()*52:4+Math.floor(i/2)*2.25+r()*2.2;
  const x=regionTrail(id,z)+side*(id==="savanna"?4+r()*20:2.9+r()*(id==="tropical"?6:13)),kind=p.trees[i%p.trees.length],scale=id==="tropical"?1.12+.50*r():id==="savanna"?.75+.40*r():.70+.48*r();
  add("tree",kind,x,z,scale,z<11?0:1);
 }
 for(let i=0;i<p.deadwood*6&&counts.deadwood<p.deadwood;i++){
  const z=3.5+r()*25,x=regionTrail(id,z)+(i%2?1:-1)*(2.6+r()*5);add("deadwood",i%3===0?"fallen_log":"hollow_stump",x,z,.65+.35*r(),z<9?0:1);
 }
 for(let i=0;i<p.rocks*4&&counts.rock<p.rocks;i++){
  const z=2.5+r()*35,x=regionTrail(id,z)+(i%2?1:-1)*(1.6+r()*6);add("rock","stone_group",x,z,(id==="boreal"?3:1.3)+r()*(id==="boreal"?6:3),z<9?0:1);
 }
 for(let i=0;i<p.plantCount*3&&counts.understory<p.plantCount;i++){
  const near=layout==="foreground"&&i<Math.ceil(p.plantCount*.65),z=near?2.05+r()*8:2.3+r()*(id==="savanna"?43:29),x=regionTrail(id,z)+(i%2?1:-1)*(1.2+r()*(near?2.7:id==="savanna"?12:5)),kind=p.plants[i%p.plants.length],scale=id==="tropical"?(kind==="fan_palm"?2.0:1.65)+r()*1.5:id==="savanna"?1+r()*.95:.8+r()*.9;
  add("understory",kind,x,z,scale,near?1:z<6?0:1);
 }
 return {id,seed,cap,layout,objects,counts,triangles};
}
