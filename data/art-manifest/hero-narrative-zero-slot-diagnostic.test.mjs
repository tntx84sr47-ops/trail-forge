// Diagnostic only: never writes a candidate asset. Operate on the pinned pilot in memory.
import { readFileSync } from 'node:fs';
import * as validator from 'gltf-validator';
function scratchZeroSlots(input){
 const doc=JSON.parse(JSON.stringify(input)),abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 const decode=uri=>{const m=/^data:application\/octet-stream;base64,([A-Za-z0-9+/=]+)$/.exec(uri);if(!m)throw Error("embedded buffer required");const s=m[1],out=new Uint8Array(s.length*3/4-(s.endsWith("==")?2:s.endsWith("=")?1:0));let j=0;for(let i=0;i<s.length;i+=4){const n=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|(Math.max(0,abc.indexOf(s[i+2]))<<6)|Math.max(0,abc.indexOf(s[i+3]));out[j++]=n>>16;if(j<out.length)out[j++]=n>>8;if(j<out.length)out[j++]=n;}return out;};
 const encode=b=>{let s="";for(let i=0;i<b.length;i+=3){const n=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);s+=abc[n>>>18]+abc[(n>>>12)&63]+(i+1<b.length?abc[(n>>>6)&63]:"=")+(i+2<b.length?abc[n&63]:"=");}return "data:application/octet-stream;base64,"+s;};
 const bytes=doc.buffers.map(b=>decode(b.uri)),original=bytes.map(b=>b.slice()),views=bytes.map(b=>new DataView(b.buffer)),changed=new Map(),counts=[];let activeChecks=0;
 for(const mesh of doc.meshes)for(const p of mesh.primitives){
  const ja=doc.accessors[p.attributes.JOINTS_0],wa=doc.accessors[p.attributes.WEIGHTS_0],jv=doc.bufferViews[ja.bufferView],wv=doc.bufferViews[wa.bufferView];
  if(ja.componentType!==5123||wa.componentType!==5126||ja.type!=="VEC4"||wa.type!=="VEC4"||ja.count!==wa.count||ja.sparse||wa.sparse)throw Error("unexpected pinned layout");
  const j0=(jv.byteOffset??0)+(ja.byteOffset??0),w0=(wv.byteOffset??0)+(wa.byteOffset??0);let n=0;
  for(let i=0;i<ja.count;i++)for(let k=0;k<4;k++){
   const j=j0+i*(jv.byteStride??8)+k*2,w=w0+i*(wv.byteStride??16)+k*4,weight=views[wv.buffer].getFloat32(w,true),index=views[jv.buffer].getUint16(j,true);
   if(weight===0&&index!==0){views[jv.buffer].setUint16(j,0,true);changed.set(jv.buffer+":"+j,true);changed.set(jv.buffer+":"+(j+1),true);n++;}
   else{if(views[jv.buffer].getUint16(j,true)!==index)throw Error("active changed");activeChecks++;}
  }counts.push(n);
 }
 let changedBytes=0;for(let k=0;k<bytes.length;k++){for(let i=0;i<bytes[k].length;i++)if(bytes[k][i]!==original[k][i]){changedBytes++;if(!changed.has(k+":"+i))throw Error("unrelated byte");}doc.buffers[k].uri=encode(bytes[k]);}
 return {doc,counts,changedBytes,activeChecks,totalBytes:bytes.reduce((s,b)=>s+b.length,0)};
}
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const {doc,...metrics}=scratchZeroSlots(input);
const report=await validator.validateString(JSON.stringify(doc),{uri:'scratch.gltf',format:'gltf',maxIssues:0,writeTimestamp:false});
console.log(JSON.stringify({metrics,issues:report.issues},null,2));
