/**
 * H12: same-asset trace -> editable glTF animation reference.
 * node art-src/hero-v2/anim-actions/build-reference-clip.mjs INPUT.glb TRACE.json OUTPUT.glb
 * Never retargets between identities, changes source mesh/skin, or drives the game.
 * Import OUTPUT.glb in Blender to edit the named Action. Contact and final art are NOT approved.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const JSON_CHUNK = 0x4e4f534a, BIN_CHUNK = 0x004e4942;
const fail = s => { throw new Error('H12: ' + s); };
function parseGlb(bytes) {
  if (bytes.length < 28) fail('short GLB');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0,true) !== 0x46546c67 || dv.getUint32(4,true) !== 2 ||
      dv.getUint32(8,true) !== bytes.length) fail('invalid GLB v2 header');
  let offset=12, doc, bin;
  while (offset < bytes.length) {
    if (offset+8 > bytes.length) fail('truncated chunk header');
    const n=dv.getUint32(offset,true), type=dv.getUint32(offset+4,true);
    offset+=8;
    if (n%4 || offset+n>bytes.length) fail('invalid chunk bounds');
    const chunk=bytes.slice(offset,offset+n);
    if (type===JSON_CHUNK && !doc && !bin) doc=JSON.parse(new TextDecoder().decode(chunk).trim());
    else if (type===BIN_CHUNK && doc && !bin) bin=chunk;
    else fail('unsupported or duplicate chunk');
    offset+=n;
  }
  if (!doc || !bin || doc.buffers?.length!==1 || doc.buffers[0].uri ||
      !Number.isInteger(doc.buffers[0].byteLength) ||
      doc.buffers[0].byteLength<0 || doc.buffers[0].byteLength>bin.length ||
      bin.length-doc.buffers[0].byteLength>3) fail('expected one embedded binary buffer');
  return {doc,bin};
}
function packGlb(doc,bin) {
  const raw=new TextEncoder().encode(JSON.stringify(doc));
  const jsonLen=(raw.length+3)&~3, binLen=(bin.length+3)&~3;
  const bytes=new Uint8Array(12+8+jsonLen+8+binLen);
  const dv=new DataView(bytes.buffer);
  dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,bytes.length,true);
  dv.setUint32(12,jsonLen,true);dv.setUint32(16,JSON_CHUNK,true);
  bytes.fill(32,20,20+jsonLen);bytes.set(raw,20);
  const at=20+jsonLen;
  dv.setUint32(at,binLen,true);dv.setUint32(at+4,BIN_CHUNK,true);bytes.set(bin,at+8);
  return bytes;
}
const goodVec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const norm=q=>Math.hypot(...q);
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);

function buildReference(original, receipt, sha256) {
  if (receipt.schema!=='trail-frontier-h12-source-motion/1' || receipt.failure ||
      !receipt.result || receipt.errors?.length || receipt.data?.invalid?.length) fail('capture not successful');
  if (!/^[0-9a-f]{64}$/.test(sha256) ||
      receipt.source?.asset?.sha256!==sha256 ||
      receipt.source.asset.bytes!==original.length) fail('served asset SHA256/length mismatch');
  if (!/^[0-9a-f]{40}$/.test(receipt.source.adapterBlob||'')) fail('missing approved adapter pin');
  if (!['gather','craft','carry','mount'].includes(receipt.action)) fail('unknown action');
  const {doc,bin}=parseGlb(original);
  const d=receipt.data, frames=d?.frames, skeleton=d?.skeleton;
  if (!Array.isArray(frames)||frames.length<10||frames.length>3000||
      !Array.isArray(skeleton)||skeleton.length<15) fail('incomplete trace');
  if (doc.skins?.length!==1 || !Array.isArray(doc.nodes)) fail('expected canonical single skin');
  const joints=doc.skins[0].joints;
  if (!Array.isArray(joints)||new Set(joints).size!==joints.length||joints.length!==skeleton.length) fail('skin/trace joint count mismatch');
  const named=new Map();
  for (const i of joints) {
    const node=doc.nodes[i];
    if (!node||typeof node.name!=='string'||named.has(node.name)||node.matrix) fail('ambiguous/matrix joint');
    named.set(node.name,i);
  }
  const traceNames=new Set(skeleton.map(b=>b.name));
  if (traceNames.size!==skeleton.length||skeleton.some(b=>!named.has(b.name))) fail('joint names do not match exact skin');
  for (const b of skeleton) {
    const i=named.get(b.name), parent=doc.nodes.findIndex(n=>n.children?.includes(i));
    if (joints.includes(parent) && doc.nodes[parent].name!==b.parent) fail('joint hierarchy mismatch: '+b.name);
  }
  const origin=frames[0].t;
  const times=frames.map((f,i)=>{
    if (!Number.isFinite(f.t)||!Array.isArray(f.bones)||f.bones.length!==skeleton.length||
        (i&&f.t<=frames[i-1].t)) fail('bad sample time or channel count');
    return Math.fround((f.t-origin)/1000);
  });
  if (times.some((t,i)=>!Number.isFinite(t)||t<0||(i&&t<=times[i-1]))) fail('float32 time collapse');
  if (new Set(frames.map(f=>f.adapterFrames)).size<5) fail('no advancing adapter');
  const count=times.length;
  const buffers=[bin];
  let cursor=bin.length;
  doc.bufferViews??=[];doc.accessors??=[];
  function append(values,type,size,bounds) {
    const offset=cursor;
    const bytes=new Uint8Array(values.length*4);
    const dv=new DataView(bytes.buffer);
    values.forEach((v,i)=>dv.setFloat32(i*4,v,true));
    cursor+=bytes.length;buffers.push(bytes);
    const bufferView=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length})-1;
    const a={bufferView,componentType:5126,count:values.length/size,type};
    if(bounds) {a.min=[values[0]];a.max=[values.at(-1)];}
    return doc.accessors.push(a)-1;
  }
  const input=append(times,'SCALAR',1,true);
  const anim={name:'H12_reference_'+receipt.action,samplers:[],channels:[],
    extras:{sourceAssetSHA256:sha256,sourceGit:receipt.source.git,adapterBlob:receipt.source.adapterBlob,
      authoringOnly:true,rootMotion:'excluded; authoritative gameplay root remains external',
      observedTiming:'rAF sample time, not simulation event time'}};
  if (doc.animations?.some(a=>a.name===anim.name)) fail('reference name already exists');
  for (let b=0;b<skeleton.length;b++) {
    const p=[],q=[],s=[];
    let prev=null;
    for(const f of frames) {
      const v=f.bones[b];
      if(!goodVec(v?.p,3)||!goodVec(v?.q,4)||!goodVec(v?.s,3)||
          v.s.some(x=>x<=0)||!goodVec(v?.w,16)) fail('invalid TRS/world matrix: '+skeleton[b].name);
      const len=norm(v.q);
      if(Math.abs(len-1)>1e-3) fail('nonunit quaternion: '+skeleton[b].name);
      let rot=v.q.map(x=>x/len);
      if(prev&&dot(prev,rot)<0) rot=rot.map(x=>-x);
      prev=rot;p.push(...v.p);q.push(...rot);s.push(...v.s);
    }
    for(const [path,values,type,size] of [['translation',p,'VEC3',3],['rotation',q,'VEC4',4],['scale',s,'VEC3',3]]) {
      const output=append(values,type,size,false);
      const sampler=anim.samplers.push({input,output,interpolation:'LINEAR'})-1;
      anim.channels.push({sampler,target:{node:named.get(skeleton[b].name),path}});
    }
  }
  doc.animations??=[];doc.animations.push(anim);doc.buffers[0].byteLength=cursor;
  const combined=new Uint8Array(cursor);
  let off=0;for(const part of buffers){combined.set(part,off);off+=part.length;}
  const output=packGlb(doc,combined);
  return {output,receipt:{status:'REFERENCE_ONLY',action:anim.name,frames:count,bones:skeleton.length,
    channels:anim.channels.length,durationSec:times.at(-1),originalBytes:original.length,outputBytes:output.length,
    originalBufferPrefixBytes:bin.length,sourceAssetSHA256:sha256,
    limitations:['same exact asset only','no root motion','not authored contact or final animation','not visual or native validation']}};
}
export {parseGlb,packGlb,buildReference};

async function main() {
  const [source,trace,target,...extra]=process.argv.slice(2);
  if(!source||!trace||!target||extra.length||!target.endsWith('.glb')||resolve(source)===resolve(target)) fail('usage: INPUT.glb TRACE.json NEW_OUTPUT.glb');
  const original=await readFile(source);
  const capture=JSON.parse(await readFile(trace,'utf8'));
  const hash=createHash('sha256').update(original).digest('hex');
  const built=buildReference(original,capture,hash);
  await writeFile(target,built.output,{flag:'wx'});
  const receipt={...built.receipt,outputSHA256:createHash('sha256').update(built.output).digest('hex')};
  await writeFile(target+'.receipt.json',JSON.stringify(receipt,null,2),{flag:'wx'});
  console.log(JSON.stringify(receipt));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) await main();
