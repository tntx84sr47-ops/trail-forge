import { readFileSync } from 'node:fs';
import { authoredSurfaceLabels } from '../../client/src/render/gfx/village-authored-surfaces.mjs';
import { edits,capture } from './ng04-authored-surface-source.mjs';
function audit(name,bytes,labels,expected){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...bytes.subarray(20,20+n))),bin=28+n;
 const p=j.meshes[0].primitives.find(p=>j.materials[p.material].name==="main");const arr=k=>{const a=j.accessors[p.attributes[k]],v=j.bufferViews[a.bufferView];if(a.componentType!==5126||a.type!=="VEC3")throw Error("bad accessor");return Array.from({length:a.count*3},(_,i)=>d.getFloat32(bin+(v.byteOffset||0)+(a.byteOffset||0)+i*4,true));};
 const [pos,nor,col]=["POSITION","NORMAL","COLOR_0"].map(arr);const a=labels(name,pos,nor,col);let checks=0;const ok=(x)=>{checks++;if(!x)throw Error("label mismatch "+name)};
 ok(a!==null&&a.length===expected.length);for(let i=0;i<a.length;i++)ok(a[i]===expected[i]);
 for(let i=0;i<a.length;i+=3)ok(a[i]===a[i+1]&&a[i]===a[i+2]);
 for(const v of [pos,nor,col]){const tmp=v[0];v[0]=tmp+.03125;ok(labels(name,pos,nor,col)===null);v[0]=tmp;}
 ok(labels(name,pos.slice(3),nor,col)===null);ok(labels("unknown",pos,nor,col)===null);
 const b=labels(name,pos,nor,col);ok(b!==a);a[0]=99;ok(b[0]!==99);
 return {checks,vertices:b.length};
}
const gen=readFileSync('scripts/gen-models.mjs','utf8');const mod=edits.reduce((s,[a,b])=>{if(s.split(a).length!==2)throw Error('source drift');return s.replace(a,b)},gen);const tagged=capture(mod);let checks=0,vertices=0;for(const name of Object.keys(tagged)){const v=audit(name,readFileSync('client/public/assets/village/'+name+'.glb'),authoredSurfaceLabels,tagged[name].prims.get('main').surface);checks+=v.checks;vertices+=v.vertices;}console.log(JSON.stringify({checks,vertices}));
