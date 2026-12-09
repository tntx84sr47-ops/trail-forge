// V10.13-ART offline spatial batching reference, no runtime draw-call claim.
import {attachedBotanicalMesh,botanicalNormals} from "./m35-botanical-attached.mjs";
export function batchBotanical(instances,{cell=2,maxVertices=65535}={}){
 if(!Array.isArray(instances)||!Number.isFinite(cell)||cell<=0||!Number.isInteger(maxVertices)||maxVertices<925||maxVertices>65535)throw Error("invalid batch limits");
 const seen=new Set(),groups=new Map();
 for(const o of instances){
  if(!o||typeof o.id!=="string"||seen.has(o.id)||!["grass","fern"].includes(o.kind)||![0,1].includes(o.lod)||!Number.isSafeInteger(o.seed)||![o.x,o.y,o.z,o.yaw,o.scale].every(Number.isFinite)||o.scale<=0)throw Error("invalid plant instance");
  seen.add(o.id);
 }
 const ordered=instances.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 for(const o of ordered){
  const key=[Math.floor(o.x/cell),Math.floor(o.z/cell),o.kind].join(":"),m=attachedBotanicalMesh(o.kind,o.seed,o.lod),n=botanicalNormals(m),count=m.positions.length/3;
  let arr=groups.get(key);if(!arr){arr=[];groups.set(key,arr);}
  let g=arr.at(-1);
  if(!g||g.positions.length/3+count>maxVertices){g={key,kind:o.kind,positions:[],normals:[],uv:[],colors:[],indices:[],flex:[],windOrigin:[],windSeed:[],windScale:[],ranges:[]};arr.push(g);}
  const base=g.positions.length/3,c=Math.cos(o.yaw),s=Math.sin(o.yaw),rotate=(x,y,z)=>[c*x-s*z,y,s*x+c*z];
  for(let i=0;i<count;i++){
   const p=rotate(...m.positions.slice(i*3,i*3+3));g.positions.push(o.x+p[0]*o.scale,o.y+p[1]*o.scale,o.z+p[2]*o.scale);g.normals.push(...rotate(...n.slice(i*3,i*3+3)));g.windOrigin.push(o.x,o.z);g.windSeed.push(o.seed%127);g.windScale.push(o.scale);
  }
  g.uv.push(...m.uv);g.colors.push(...m.colors);g.flex.push(...m.flex);g.indices.push(...m.indices.map(i=>i+base));g.ranges.push({id:o.id,firstVertex:base,vertexCount:count,firstIndex:g.indices.length-m.indices.length,indexCount:m.indices.length});
 }
 return [...groups.keys()].sort().flatMap(k=>groups.get(k));
}
