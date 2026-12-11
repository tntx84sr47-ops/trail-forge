import { readFileSync } from 'node:fs';
import { changes } from './ng04-facade-recess-source.mjs';
import { edits,capture } from './ng04-authored-surface-source.mjs';
import { interiorSource,interiorGen } from './ng04-interior-house-a-source.mjs';
import { doorSource,doorVariant } from './ng04-house-a-entry-source.mjs';
import { finishSource,finishVariant } from './ng04-house-a-finish-source.mjs';
import { interiorTags } from './ng04-interior-material-provenance.mjs';
import { authoredSurfaceLabels } from '../../client/src/render/gfx/village-authored-surfaces.mjs';
import { interiorTone } from '../../client/src/render/gfx/village-interior-detail.mjs';
function parse(a){const d=new DataView(a.buffer,a.byteOffset,a.byteLength);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==a.length)throw Error("bad GLB");const n=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...a.subarray(20,20+n))),bin=28+n;const prims=new Map();for(const p of j.meshes[0].primitives){const arr=k=>{const ac=j.accessors[p.attributes[k]],v=j.bufferViews[ac.bufferView];if(ac.componentType!==5126||ac.type!=="VEC3")throw Error("bad attribute");return Array.from({length:ac.count*3},(_,i)=>d.getFloat32(bin+(v.byteOffset||0)+(ac.byteOffset||0)+i*4,true));};prims.set(j.materials[p.material].name,{pos:arr("POSITION"),nor:arr("NORMAL"),col:arr("COLOR_0")});}return {prims};}
function apply(s,edits){for(const [a,b] of edits){if(s.split(a).length!==2)throw Error('drift '+a);s=s.replace(a,b);}return s;}
const gen=readFileSync('scripts/gen-models.mjs','utf8'),furnished=interiorGen(apply(gen,changes),interiorSource);
const variants=[['furnished',furnished],...['closed','open'].flatMap(n=>{const s=doorVariant(furnished,n==='open',doorSource);return [['entry_'+n,s],['finished_'+n,finishVariant(s,finishSource)]];})];
let actualLabels=0,checks=0;
const ok=(v,m)=>{checks++;if(!v)throw Error(m)};
for(const [name,source] of variants){
 const plain=capture(source).house_a.prims.get('main'),expected=capture(apply(source,[...edits,...(name==='furnished'?interiorTags.slice(0,-1):interiorTags)])).house_a.prims.get('main');
 for(const k of ['pos','nor','col'])ok(plain[k].length===expected[k].length&&plain[k].every((v,i)=>v===expected[k][i]),'instrumentation changed channels');
 const p=parse(readFileSync('docs/art/ng04-interior-preview/house_a_'+name+'.glb')).prims.get('main'),labels=authoredSurfaceLabels('house_a',p.pos,p.nor,p.col);
 ok(!!labels&&labels.length===expected.surface.length,'signature');
 for(let i=0;i<labels.length;i++){ok(labels[i]===expected.surface[i],'label');if(i%3===0)ok(labels[i]===labels[i+1]&&labels[i]===labels[i+2],'mixed face');}
 actualLabels+=labels.length;
 const prior=p.pos[0];p.pos[0]+=.01;ok(authoredSurfaceLabels('house_a',p.pos,p.nor,p.col)===null,'guard');p.pos[0]=prior;
}
let toneChecks=0;
for(const k of [5,6,7])for(let i=0;i<127;i++)for(let j=0;j<131;j++){const u=(i+.37)/127,v=(j+.19)/131,a=interiorTone(k,u,v);
 ok(Number.isFinite(a)&&a>=.72&&a<=1.28,'range');
 ok(Math.abs(a-interiorTone(k,u+1,v))<1e-10&&Math.abs(a-interiorTone(k,u,v-1))<1e-10,'repeat');
 ok(interiorTone(k,u,v,1,1)===1,'minified');toneChecks+=3;
}
console.log(JSON.stringify({actualLabels,toneChecks,checks}));
