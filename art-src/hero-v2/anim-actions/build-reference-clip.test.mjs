import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { parseGlb, buildReference } from './build-reference-clip.mjs';

// Actual game asset; synthetic motion only. This is an offline converter test,
// not evidence of actual action timing, physical contact, or Blender rendering.
const bytes=await readFile(new URL('../../../client/public/assets/hero-v2/hero-g1-father-a-starter.glb',import.meta.url));
const hash=createHash('sha256').update(bytes).digest('hex');
const {doc,bin}=parseGlb(bytes);
const joints=doc.skins[0].joints;
const skeleton=joints.map(i=>({name:doc.nodes[i].name,parent:doc.nodes.find(n=>n.children?.includes(i))?.name??null}));
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function fixture(){
  return {schema:'trail-frontier-h12-source-motion/1',failure:null,result:{frameCount:12},errors:[],
    source:{asset:{sha256:hash,bytes:bytes.length},adapterBlob:'b'.repeat(40),git:'c'.repeat(40)},action:'gather',
    data:{invalid:[],skeleton:structuredClone(skeleton),frames:Array.from({length:12},(_,t)=>({
      t:t*34,adapterFrames:t,bones:joints.map(i=>{const n=doc.nodes[i];return {
        p:(n.translation??[0,0,0]).slice(),q:(n.rotation??[0,0,0,1]).map(x=>t%2?-x:x),
        s:(n.scale??[1,1,1]).slice(),w:identity.slice()
      };})
    }))}};
}
test('actual source: append reference without modifying original mesh, skin, materials, nodes or binary prefix',()=>{
  const built=buildReference(bytes,fixture(),hash);
  const out=parseGlb(built.output);
  assert.equal(built.receipt.channels,joints.length*3);
  assert.deepEqual(out.bin.slice(0,bin.length),Uint8Array.from(bin));
  for(const k of ['nodes','meshes','skins','materials'])assert.deepEqual(out.doc[k],doc[k]);
  for(const k of ['accessors','bufferViews'])assert.deepEqual(out.doc[k].slice(0,doc[k].length),doc[k]);
  const anim=out.doc.animations.at(-1);
  assert.equal(anim.name,'H12_reference_gather');
  assert.equal(anim.extras.sourceAssetSHA256,hash);
  const acc=out.doc.accessors[anim.samplers[1].output],view=out.doc.bufferViews[acc.bufferView];
  const dv=new DataView(out.bin.buffer,out.bin.byteOffset+view.byteOffset,view.byteLength);
  for(let i=0;i<4;i++)assert.ok(Math.abs(dv.getFloat32(i*4,true)-dv.getFloat32((i+4)*4,true))<1e-7);
});
const bad=[
 ['mismatched asset',x=>x.source.asset.sha256='0'.repeat(64)],
 ['failed capture',x=>x.failure='test'],
 ['missing adapter pin',x=>delete x.source.adapterBlob],
 ['unknown joint',x=>x.data.skeleton[0].name='missing'],
 ['nonmonotonic timestamps',x=>x.data.frames[1].t=0],
 ['invalid quaternion',x=>x.data.frames[0].bones[0].q=[0,0,0,0]],
 ['negative scale',x=>x.data.frames[0].bones[0].s=[1,-1,1]],
 ['nonfinite matrix',x=>x.data.frames[0].bones[0].w[0]=NaN],
 ['frozen adapter',x=>x.data.frames.forEach(f=>f.adapterFrames=0)],
 ['incomplete trace',x=>x.data.frames.length=2]
];
for(const [name,mutate] of bad)test('reject '+name,()=>{const x=fixture();mutate(x);assert.throws(()=>buildReference(bytes,x,hash),/H12:/);});
