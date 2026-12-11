// W2-09 isolated ruin gallery; no runtime, terrain, or collision changes.
import {exportArch} from './w2-09-shrine-arch-export.mjs';
import {base64} from './w2-09-limestone-material.mjs';
export function buildGallery(){
 const g=exportArch({lod:1}).gltf,rows=[],indices=[],pieces=[],stations=[0,-4,-8];
 const hash=(n,s=0)=>{let h=Math.imul(n+913,0x45d9f3b)^Math.imul(s+211,0x119de1f3);h=Math.imul(h^(h>>>16),0x45d9f3b);return((h^(h>>>16))>>>0)/4294967295;};
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function box(name,x0,y0,z0,x1,y1,z1,tone=1){
  if(!(x1>x0&&y1>y0&&z1>z0))throw Error('invalid box '+name);
  const first=indices.length/3,id=pieces.length,c=[tone*(.92+.08*hash(id)),tone*(.91+.08*hash(id)),tone*(.88+.08*hash(id))];
  const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  for(const [face,n] of [[[0,3,2,1],[0,0,-1]],[[4,5,6,7],[0,0,1]],[[0,4,7,3],[-1,0,0]],[[1,2,6,5],[1,0,0]],[[0,1,5,4],[0,-1,0]],[[3,7,6,2],[0,1,0]]]){
   const ref=Math.abs(n[1])>.95?[0,0,1]:[0,1,0],t=cross(ref,n),b=cross(n,t),i=rows.length;
   for(const k of face){const v=p[k];rows.push([...v,...n,dot(v,t)/2,dot(v,b)/2,...t,1,...c]);}
   indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  pieces.push({name,firstTriangle:first,triangles:12,min:[x0,y0,z0],max:[x1,y1,z1]});
 }
 box('foundation',-2.15,-.30,-10.2,2.15,-.045,2.2,.72);
 for(let j=0;j<16;j++)for(let i=0;i<5;i++){
  const z=2.16-j*.77,x=-2.12+i*.85,h=-.035+.025*hash(j*7+i,5);
  box('paving_'+j+'_'+i,x,-.047,z-.744,x+.824,h,z,.82+.14*hash(j*7+i,9));
 }
 for(const sign of [-1,1]){
  const [x0,x1]=sign<0?[-2.18,-1.80]:[1.80,2.18];
  for(let row=0;row<6;row++){
   const h=.025+row*.405,offset=row%2?.49:0;
   for(let k=0;k<12;k++){
    let hi=1.76-k*.98-offset,lo=hi-.954;
    if(lo< -9.50)continue;
    if(row>2&&k>=8&&hash(k+sign*21,row)>.53)continue;
    if(row>4&&k>=4&&hash(k+sign*13,row+8)>.38)continue;
    box('wall_'+sign+'_'+row+'_'+k,x0,h,lo,x1+(sign>0?.028*hash(k,row):0),h+.385,hi,.78+.13*hash(k,row+19));
   }
  }
  box('coping_'+sign,x0-.04,2.435,-3.64,x1+.04,2.55,1.72,.83);
  const [bx0,bx1]=sign<0?[-1.80,-1.18]:[1.18,1.80];
  for(const z of [-2.18,-6.18])box('bench_'+sign+'_'+z,bx0,.0,z-.55,bx1,.49,z+.55,.84);
 }
 box('altar_base',.98,0,-9.70,1.78,.18,-8.88,.82);
 box('altar_body',1.08,.18,-9.61,1.68,.75,-8.97,.91);
 box('altar_cap',1.00,.75,-9.69,1.76,.87,-8.89,.98);
 const vertexBytes=rows.length*60,indexBytes=indices.length*2,bytes=new Uint8Array(vertexBytes+indexBytes),dv=new DataView(bytes.buffer);
 rows.forEach((v,i)=>v.forEach((x,j)=>dv.setFloat32(i*60+j*4,x,true)));
 indices.forEach((x,i)=>dv.setUint16(vertexBytes+i*2,x,true));
 if(rows.length>65535)throw Error('index overflow');
 const min=[0,1,2].map(j=>rows.reduce((m,v)=>Math.min(m,Math.fround(v[j])),Infinity)),max=[0,1,2].map(j=>rows.reduce((m,v)=>Math.max(m,Math.fround(v[j])),-Infinity));
 g.buffers.push({byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+base64(bytes)});
 g.bufferViews.push({buffer:1,byteOffset:0,byteLength:vertexBytes,byteStride:60,target:34962},{buffer:1,byteOffset:vertexBytes,byteLength:indexBytes,target:34963});
 const attrs=[['VEC3',0],['VEC3',12],['VEC2',24],['VEC4',32],['VEC3',48]].map(([type,byteOffset])=>({bufferView:2,byteOffset,componentType:5126,count:rows.length,type}));
 Object.assign(attrs[0],{min,max});g.accessors.push(...attrs,{bufferView:3,componentType:5123,count:indices.length,type:'SCALAR',min:[0],max:[rows.length-1]});
 g.meshes.push({name:'gallery_masonry',primitives:[{attributes:{POSITION:6,NORMAL:7,TEXCOORD_0:8,TANGENT:9,COLOR_0:10},indices:11,material:0}]});
 g.nodes=stations.map((z,i)=>({name:'arch_'+i,mesh:0,translation:[0,0,z]}));g.nodes.push({name:'gallery_masonry',mesh:1});g.scenes=[{nodes:[0,1,2,3]}];
 g.asset.generator='Trail Frontier W2-09 gallery study';
 g.extras={purpose:'offline composition study only; not world placement or collision',stations,archTriangles:g.accessors[5].count/3,galleryPieces:pieces,route:{x:0,zStart:2,zEnd:-10,halfWidth:.65,bottom:.15,top:2.15}};
 return {gltf:g,rows,indices,pieces,stations};
}
