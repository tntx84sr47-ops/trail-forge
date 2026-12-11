// Narrow source-pinned repair of the three existing grayscale rock assets.
// Copy original GLB bytes; modify only out-of-range COLOR_0 Float32 components.
export const ROCK_PINS=Object.freeze([
 {name:'rock_a',sha:'7c65790c051f469d70df2857251572e36ee1a6ee',bytes:43380,expected:1017},
 {name:'rock_b',sha:'09282508be76228485c62f428ae1bbaa4616ae6e',bytes:43384,expected:927},
 {name:'rock_c',sha:'486f5c937e21df6f136478da04312aaa556ea7ca',bytes:43380,expected:963}
]);
const need=(v,m)=>{if(!v)throw Error(m);};
export function repairRockColor(input,decodeJson){
 need(input instanceof Uint8Array&&input.length>=28&&input.length<=50000,'rock GLB size');
 const b=Uint8Array.from(input),dv=new DataView(b.buffer);
 need(dv.getUint32(0,true)===0x46546c67&&dv.getUint32(4,true)===2&&dv.getUint32(8,true)===b.length,'rock GLB header');
 const n=dv.getUint32(12,true),binStart=28+n;
 need(n>0&&n%4===0&&binStart<=b.length&&dv.getUint32(16,true)===0x4e4f534a&&dv.getUint32(20+n,true)===b.length-binStart&&dv.getUint32(24+n,true)===0x004e4942,'rock chunk layout');
 const j=JSON.parse(decodeJson(b.subarray(20,20+n)));
 need(j.asset?.version==='2.0'&&j.meshes?.length===1&&j.meshes[0].primitives?.length===1&&j.buffers?.length===1&&j.buffers[0].byteLength===42240&&j.buffers[0].byteLength===b.length-binStart,'rock inventory');
 const p=j.meshes[0].primitives[0],id=p.attributes?.COLOR_0,a=j.accessors?.[id],v=j.bufferViews?.[a?.bufferView];
 need((p.mode??4)===4&&p.indices===undefined&&a?.type==='VEC3'&&a.componentType===5126&&a.count===960&&!(a.byteOffset??0)&&!a.normalized&&!a.sparse&&!a.min&&!a.max&&v?.buffer===0&&v.byteOffset===23040&&v.byteLength===11520&&v.byteStride===undefined,'rock color layout');
 need(Object.values(p.attributes).filter(x=>x===id).length===1&&j.accessors.filter(x=>x.bufferView===a.bufferView).length===1,'exclusive color accessor');
 for(const [i,w] of j.bufferViews.entries())if(i!==a.bufferView)need(w.buffer===0&&Number.isSafeInteger(w.byteOffset??0)&&Number.isSafeInteger(w.byteLength)&&((w.byteOffset??0)+w.byteLength<=v.byteOffset||(w.byteOffset??0)>=v.byteOffset+v.byteLength),'overlapping view');
 const start=binStart+v.byteOffset,end=start+v.byteLength;
 let components=0,vertices=0,maxBefore=0,minBefore=Infinity,maxAfter=0,minAfter=Infinity;
 for(let i=start;i<end;i+=12){
  const rgb=[dv.getFloat32(i,true),dv.getFloat32(i+4,true),dv.getFloat32(i+8,true)];
  need(rgb.every(x=>Number.isFinite(x)&&x>=0&&x<=1.1)&&rgb.every(x=>x===rgb[0]),'unexpected source color');
  minBefore=Math.min(minBefore,rgb[0]);maxBefore=Math.max(maxBefore,rgb[0]);const c=Math.min(1,rgb[0]);
  minAfter=Math.min(minAfter,c);maxAfter=Math.max(maxAfter,c);
  if(c!==rgb[0]){vertices++;components+=3;for(let k=0;k<3;k++)dv.setFloat32(i+k*4,c,true);}
 }
 let changedBytes=0;
 for(let i=0;i<b.length;i++)if(b[i]!==input[i]){need(i>=start&&i<end,'changed noncolor byte');changedBytes++;}
 return {bytes:b,stats:{vertices,components,changedBytes,minBefore,maxBefore,minAfter,maxAfter,colorStart:start,colorEnd:end}};
}
