// P0 regression of the existing M38 static GLB parser, not official glTF validation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {parseStaticGlb} from './golden-props.mjs';
export function testStaticAdmission(bytes,encode,encodeUtf8,parse=parseStaticGlb){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),len=d.getUint32(12,true);
 const j=JSON.parse(String.fromCharCode(...bytes.subarray(20,20+len))),bin=bytes.slice(28+len);
 const copy=x=>JSON.parse(JSON.stringify(x));
 function repack(doc,data=bin,reverse=false){
  const raw=encodeUtf8(JSON.stringify(doc)),n=Math.ceil(raw.length/4)*4,b=new Uint8Array(28+n+data.length),v=new DataView(b.buffer);
  v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,b.length,true);
  const chunk=(off,kind,payload,size,pad)=>{v.setUint32(off,size,true);v.setUint32(off+4,kind,true);b.fill(pad,off+8,off+8+size);b.set(payload,off+8);};
  if(reverse){chunk(12,0x004e4942,data,data.length,0);chunk(20+data.length,0x4e4f534a,raw,n,32);}
  else{chunk(12,0x4e4f534a,raw,n,32);chunk(20+n,0x004e4942,data,data.length,0);}
  return b;
 }
 const cases=[],mut=(name,f)=>{const x=copy(j);f(x);cases.push([name,repack(x)]);},byteMut=(name,f)=>{const b=bytes.slice();f(new DataView(b.buffer,b.byteOffset,b.byteLength));cases.push([name,b]);};
 byteMut('magic',v=>v.setUint32(0,0,true));byteMut('version',v=>v.setUint32(4,1,true));byteMut('total length',v=>v.setUint32(8,0,true));
 cases.push(['BIN before JSON',repack(j,bin,true)]);
 mut('material reference',x=>x.meshes[0].primitives[0].material=99);
 mut('scene root',x=>x.scenes[0].nodes[0]=99);
 mut('accessor bufferView',x=>x.accessors[0].bufferView=99);
 mut('accessor alignment',x=>x.accessors[0].byteOffset=1);
 mut('oversized count',x=>x.accessors[1].count=999999);
 mut('POSITION bounds',x=>x.accessors[1].min[0]+=1);
 mut('view outside BIN',x=>x.bufferViews[0].byteLength=bin.length+4);
 mut('roughness',x=>x.materials[0].pbrMetallicRoughness.roughnessFactor=2);
 mut('node cycle',x=>x.nodes[1].children=[0]);
 mut('attribute count',x=>x.accessors[2].count-=1);
 const nan=bin.slice();new DataView(nan.buffer).setFloat32(j.bufferViews[j.accessors[1].bufferView].byteOffset,NaN,true);cases.push(['nonfinite position',repack(j,nan)]);
 const index=bin.slice();new DataView(index.buffer).setUint16(j.bufferViews[j.accessors[0].bufferView].byteOffset,65535,true);cases.push(['index range',repack(j,index)]);
 const invalidUtf=bytes.slice();invalidUtf[20]=0xff;cases.push(['malformed UTF8',invalidUtf]);
 const unicode=copy(j);unicode.nodes[0].name='Сосна 🌲';const unicodeBytes=repack(unicode);
 let checks=0;const check=v=>{checks++;assert.ok(v,'static admission '+checks);};
 check(parse(bytes,encode).nodes.length===j.nodes.length);
 check(parse(unicodeBytes,encode).nodes[0].name===unicode.nodes[0].name);
 for(const [name,b] of cases){let rejected=false;try{parse(b,encode)}catch{rejected=true}check(rejected);}
 return {checks,cases:cases.map(([name])=>name),unicode:unicode.nodes[0].name};
}
const root=process.argv[2];if(!root)throw Error('Usage: node static-prop-admission-p0.test.mjs <pinned-world-root>');
const bytes=readFileSync(resolve(root,'client/public/assets/nature/PineTree_1.glb'));
assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),'ad802951468ccc02465a2a0ee1b4a7395acc28fb');
console.log(JSON.stringify(testStaticAdmission(bytes,b=>Buffer.from(b).toString('base64'),s=>Buffer.from(s,'utf8'))));
