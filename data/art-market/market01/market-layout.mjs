// Visual-only isolated market compositions; node market-layout.mjs. No stock or collision authority.
function layoutCatalog(models,lod){
 const variants=[
 {id:"morning",name:"Morning produce",items:[["apple-crate",-.76,.9,.28,0],["pear-crate",0,.9,.28,0],["cabbage-crate",.76,.9,.28,0],["carrot-crate",-.76,.9,-.28,0],["onion-crate",0,.9,-.28,0],["potato-crate",.76,.9,-.28,0],["grain-sack-full",-.56,0,.13,.12],["grain-sack-full",.05,0,.13,-.15],["grain-sack-half",.65,0,.13,.1]]},
 {id:"mixed",name:"Mixed trade",items:[["apple-crate",-.76,.9,.25,0],["onion-crate",0,.9,.25,0],["wicker-basket",.76,.9,.22,.12],["potato-crate",-.76,.9,-.29,0],["grain-sack-half",.76,.9,-.29,0],["grain-sack-full",-.55,0,.13,-.1],["grain-sack-half",.14,0,.13,.08]]},
 {id:"closing",name:"Closing time",items:[["pear-crate",-.72,.9,.24,0],["wicker-basket",.02,.9,.23,-.11],["grain-sack-half",.72,.9,-.23,.12],["grain-sack-full",.4,0,.12,-.12]]}
 ];
 return variants.map(v=>{
   let placed=[["market-stall",0,0,0,0],...v.items].map(([family,x,y,z,yaw],i)=>{
     let asset=family+"-lod"+lod+".gltf",g=models[asset];if(!g)throw Error(asset);
     let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],triangles=0;
     for(let prim of g.meshes[0].primitives){let a=g.accessors[prim.attributes.POSITION];triangles+=g.accessors[prim.indices].count/3;if(!a.min||!a.max)throw Error("bounds");
       for(let X of [a.min[0],a.max[0]])for(let Y of [a.min[1],a.max[1]])for(let Z of [a.min[2],a.max[2]]){let q=[x+Math.cos(yaw)*X+Math.sin(yaw)*Z,y+Y,z-Math.sin(yaw)*X+Math.cos(yaw)*Z];for(let k=0;k<3;k++){min[k]=Math.min(min[k],q[k]);max[k]=Math.max(max[k],q[k])}}}
     return {id:"prop"+i,asset,position:[x,y,z],yawRadians:yaw,bounds:{min,max},triangles,primitives:g.meshes[0].primitives.length};
   });
   const items=placed.slice(1),floor=items.filter(a=>a.position[1]===0),table=items.filter(a=>a.position[1]===.9);let pairs=0,minClear=Infinity;
   for(let a of table){let {min,max}=a.bounds;if(Math.abs(min[1]-.9)>1e-6||min[0]<-1.18||max[0]>1.18||min[2]<-.559||max[2]>.559)throw Error("table support "+a.asset)}
   for(let a of floor){let {min,max}=a.bounds;if(Math.abs(min[1])>1e-6||max[1]>.69||min[0]<-1.01||max[0]>1.01)throw Error("floor/apron clearance "+a.asset)}
   for(let group of [table,floor])for(let i=0;i<group.length;i++)for(let j=0;j<i;j++){let a=group[i].bounds,b=group[j].bounds,dx=Math.max(a.min[0]-b.max[0],b.min[0]-a.max[0]),dz=Math.max(a.min[2]-b.max[2],b.min[2]-a.max[2]);if(dx<0&&dz<0)throw Error("overlap "+v.id);minClear=Math.min(minClear,Math.max(dx,dz));pairs++}
   let triangles=placed.reduce((s,a)=>s+a.triangles,0),primitives=placed.reduce((s,a)=>s+a.primitives,0);if(triangles>(lod===0?42000:10000))throw Error("layout budget");
   return {id:v.id,lod,name:v.name,placed,triangles,primitives,pairChecks:pairs,minProjectedGapMeters:minClear};
 });
}
import {readFileSync,writeFileSync} from 'node:fs';
const families=["market-stall","potato-crate","apple-crate","pear-crate","cabbage-crate","carrot-crate","onion-crate","wicker-basket","grain-sack-full","grain-sack-half"];for(const lod of [0,1]){const files=families.map(k=>k+'-lod'+lod+'.gltf');const models=Object.fromEntries(files.map(path=>[path,JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))]));writeFileSync(new URL('market-layout-lod'+lod+'.json',import.meta.url),JSON.stringify(layoutCatalog(models,lod),null,2)+'\n');}
export {layoutCatalog};
