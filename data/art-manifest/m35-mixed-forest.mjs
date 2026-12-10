// V10.17-ART authored mixed-age woodland study. Not a canonical world placement.
import {layeredTree} from "./m35-layered-crowns.mjs";
import {deadwoodMesh} from "./m35-deadwood.mjs";
import {globalPlant} from "./m35-global-flora.mjs";
export const FOREST_CAMERA={eye:[0,1.68,0],target:[0,2.2,16]};
const slots=[[-3.9,5.8], [4.1,7.4],[-6.9,11],[6.6,13],[-3.7,15.3],[3.8,18],[-9.2,19],[9.1,21],[-5.7,26],[5.8,27],[-.3,32],[-11,29],[11,30]];
const forms=["oak","birch","spruce","oak","birch","spruce","oak","birch","spruce","oak","spruce","birch","oak"];
const ages=[1.22,.62,.95,1.04,.40,.75,1.12,.83,.56,1.15,.9,.43,.69];
export function buildMixedForest(seed=42,mode="mixed"){
 if(!Number.isSafeInteger(seed)||!["uniform","mixed"].includes(mode))throw Error("invalid forest study");
 const objects=[],add=(family,kind,x,z,scale,lod,yaw)=>{const meshSeed=seed+objects.length*31,m=family==="tree"?layeredTree(kind,meshSeed,lod):family==="deadwood"?deadwoodMesh(kind,meshSeed,lod):globalPlant(kind,meshSeed,lod);objects.push({family,kind,x,z,scale,lod,yaw,meshSeed,triangles:m.indices.length/3});};
 for(let i=0;i<slots.length;i++){const [x,z]=slots[i];add("tree",forms[i],x,z,mode==="mixed"?ages[i]:.9,z<10?0:1,i*2.399963);}
 if(mode==="mixed"){
  add("deadwood","fallen_log",-3.8,3.9,.85,0,.24);
  add("deadwood","hollow_stump",2.4,4.5,1,0,0);
  add("deadwood","snag",4.9,11.1,.87,1,0);
  add("deadwood","fallen_log",5.2,16,.85,1,1.5);
  for(let i=0;i<24;i++){const sign=i%2?-1:1,x=sign*(2.05+(i%4)*.54),z=3.1+Math.floor(i/2)*1.75;add("understory",i%3===0?"broadleaf":i%3===1?"heather":"conifer_sapling",x,z,.9+(i%5)*.13,1,i*1.7);}
 }
 return {seed,mode,objects,triangles:objects.reduce((s,o)=>s+o.triangles,0)};
}
