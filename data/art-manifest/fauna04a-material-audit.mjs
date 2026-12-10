import {buildFauna04} from "./fauna04a-mesh.mjs";
import {wildCoat} from "./fauna04a-coat.mjs";
import {makeWildAtlas,wildVariants} from "./fauna04a-gltf.mjs";
import {coatPng} from "./fauna02-deer-coat-gltf.mjs";
export function auditWildMaterials(d,kind){
 let checks=0,pixelBytes=0,materialProbes=0;const rows=[],ok=(v,m)=>{checks++;if(!v)throw Error(m);};
 const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
 function checkPng(bin,rgb,size){
 const v=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);ok([137,80,78,71,13,10,26,10].every((x,i)=>bin[i]===x),"PNG signature");let off=8,idat=null;
 while(off<bin.length){const len=v.getUint32(off),tag=String.fromCharCode(...bin.slice(off+4,off+8));ok(off+len+12<=bin.length,"chunk");let crc=0xffffffff;for(let i=off+4;i<off+8+len;i++)crc=table[(crc^bin[i])&255]^(crc>>>8);ok(((crc^0xffffffff)>>>0)===v.getUint32(off+8+len),"CRC");if(tag==="IHDR")ok(v.getUint32(off+8)===size&&v.getUint32(off+12)===size&&bin[off+16]===8&&bin[off+17]===2,"RGB");if(tag==="IDAT")idat=bin.subarray(off+8,off+8+len);off+=len+12;}
 ok(idat&&idat[0]===0x78&&idat[1]===1,"stored zlib");let cursor=2,pos=0,a=1,b=0,err=0,scan=size*3+1;while(cursor<idat.length-4){const flag=idat[cursor++],len=idat[cursor]|idat[cursor+1]<<8,inv=idat[cursor+2]|idat[cursor+3]<<8;cursor+=4;ok((flag&6)===0&&((len^inv)&65535)===65535,"deflate stored");for(let j=0;j<len;j++,pos++){const value=idat[cursor+j],x=pos%scan,y=Math.floor(pos/scan),expected=x===0?0:rgb[y*size*3+x-1];if(value!==expected)err++;a=(a+value)%65521;b=(b+a)%65521;}cursor+=len;if(flag&1)break;}ok(pos===size*scan&&err===0,"exact raw RGB");ok((((b<<16)|a)>>>0)===new DataView(idat.buffer,idat.byteOffset,idat.byteLength).getUint32(idat.length-4),"Adler");pixelBytes+=rgb.length;
 }
 for(const tier of ["near","mid"]){
 const src=d.buildFauna04(kind,tier);let base=null;
 for(const variant of d.wildVariants[kind]){
 const a=d.makeWildAtlas(kind,tier,{variant}),m=a.mesh;ok(a.overlapPixels===0,"atlas overlap");ok(m.indices.every((v,i)=>m.sourceVertices[v]===src.indices[i]),"face parity");for(let i=0;i<m.sourceVertices.length;i++){const j=m.sourceVertices[i];for(const [key,n] of [["positions",3],["normals",3],["joints",4],["weights",4]])ok(m[key].slice(i*n,i*n+n).every((x,k)=>x===src[key][j*n+k]),"seam");const t=m.tangents.slice(i*4,i*4+3),n=m.normals.slice(i*3,i*3+3);ok(Math.abs(Math.hypot(...t)-1)<1e-8&&Math.abs(t.reduce((s,v,k)=>s+v*n[k],0))<1e-8,"tangent");}
 let err=0,count=0;const encode=x=>255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);
 for(let f=0;f<src.indices.length/3;f++)for(const w of [[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]){
 const ids=src.indices.slice(f*3,f*3+3),ix=m.indices.slice(f*3,f*3+3),p=[0,1,2].map(k=>ids.reduce((s,i,j)=>s+w[j]*src.positions[i*3+k],0)),uv=[0,1].map(k=>ix.reduce((s,i,j)=>s+w[j]*m.uv[i*2+k],0)),x=uv[0]*a.size-.5,y=uv[1]*a.size-.5,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,owner=a.chartOfVertex[ix[0]],ref=d.wildCoat(kind,p,variant,41).color;
 const ids4=[j*a.size+i,j*a.size+i+1,(j+1)*a.size+i,(j+1)*a.size+i+1],ws=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy];ok(ids4.every(z=>a.owner[z]===owner),"bilinear chart ownership");for(let k=0;k<3;k++){const c=ids4.reduce((s,z,h)=>s+ws[h]*a.baseColor[z*3+k],0);err+=Math.abs(c-encode(ref[k]));count++;}materialProbes++;
 }
 let paletteDelta=0,n=0;if(base){for(let i=0;i<a.owner.length;i++)if(a.owner[i]>=0){for(let j=0;j<3;j++){paletteDelta+=Math.abs(base[i*3+j]-a.baseColor[i*3+j]);n++;}}ok(paletteDelta/n>1,"distinct palette");}else base=a.baseColor;
 for(const k of ["baseColor","normal","orm"])checkPng(d.coatPng(a[k],a.size,a.size),a[k],a.size);
 rows.push({kind,tier,variant,charts:a.charts,emptyFaces:a.emptyFaces,colorMAE:err/count,paletteDelta:n?paletteDelta/n:0,size:a.size});
 }}return {checks,pixelBytes,materialProbes,rows};
}
const kinds=process.argv.slice(2);for(const kind of kinds.length?kinds:["wolf","fox","rabbit"])console.log(JSON.stringify(auditWildMaterials({buildFauna04,wildCoat,makeWildAtlas,wildVariants,coatPng},kind),null,2));
