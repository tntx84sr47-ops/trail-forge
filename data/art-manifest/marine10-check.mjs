import assert from 'node:assert/strict';
import {marineBuildRecipe,marineConstruction,marineRepair} from './marine10-build.mjs';
import {constructionAssets,constructionGltf} from './marine10-export.mjs';
let checks=0;const check=(v,m)=>{checks++;assert.ok(v,m);};
const stats=[];
for(const kind of ['rowboat','ferry'])for(const lod of ['near','mid']){
 const r=marineBuildRecipe(kind,lod),src=r.source,n=src.positions.length/9,coverage=new Uint8Array(n);
 for(const p of r.parts)for(let i=p.a;i<p.b;i++)coverage[i]++;
 check(coverage.every(x=>x===1),'exact partition');
 const final=marineConstruction(r,5).mesh;check(JSON.stringify(final)===JSON.stringify(src),'exact complete model');
 const fitted=marineConstruction(r,4).mesh;check(fitted.positions.length===src.positions.length,'all source triangles included');
 const counts=[];for(let stage=0;stage<6;stage++){let prev=0;for(let i=0;i<=20;i++){const a=marineConstruction(r,stage,i/20),m=a.mesh;
 check(m.positions.length%9===0&&m.normals.length===m.positions.length&&m.colors.length===m.positions.length&&m.uv.length===m.positions.length*2/3,'attribute cardinality');
 check(m.positions.every(Number.isFinite)&&m.normals.every(Number.isFinite)&&m.colors.every(Number.isFinite)&&m.uv.every(Number.isFinite),'finite geometry');
 if(stage!==2||i!==20)check(a.triangles>=prev,'monotonic within stage except scaffold removal');prev=a.triangles;
 }counts.push(prev);}
 for(const condition of [0,.25,.5,.75,1]){const a=marineRepair(r,condition,42),b=marineRepair(r,Math.min(1,condition+.25),42);check(JSON.stringify(a.mesh.positions)===JSON.stringify(src.positions)&&JSON.stringify(a.mesh.normals)===JSON.stringify(src.normals)&&JSON.stringify(a.mesh.sockets)===JSON.stringify(src.sockets),'repair geometry invariant');
 for(let i=0;i<src.colors.length;i++)check(a.mesh.colors[i]>=0&&a.mesh.colors[i]<=b.mesh.colors[i]&&b.mesh.colors[i]<=src.colors[i],'monotonic restoration');
 if(condition===1)check(JSON.stringify(a.mesh.colors)===JSON.stringify(src.colors),'fully restored exact palette');}
 stats.push({kind,lod,counts});
}
function decode(s){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];for(let i=0;i<s.length;i+=4){const v=(a.indexOf(s[i])<<18)|(a.indexOf(s[i+1])<<12)|((a.indexOf(s[i+2])&63)<<6)|(a.indexOf(s[i+3])&63);out.push(v>>16&255);if(s[i+2]!=='=')out.push(v>>8&255);if(s[i+3]!=='=')out.push(v&255);}return new DataView(Uint8Array.from(out).buffer);}
const assets=constructionAssets();check(assets.length===28,'asset count');let bytes=0;for(const a of assets){const g=constructionGltf(a),m=a.mesh,d=decode(g.buffers[0].uri.split(',')[1]);check(g.nodes[0].extras.artOnly&&g.meshes[0].primitives.length===1&&d.byteLength===m.positions.length/3*44,'portable contract');bytes+=d.byteLength;
 for(const [k,arr] of [m.positions,m.normals,m.colors,m.uv].entries())for(let i=0;i<arr.length;i++)check(d.getFloat32(g.bufferViews[k].byteOffset+i*4,true)===Math.fround(arr[i]),'float roundtrip');}
console.log('MARINE-10 PASS',checks,stats,{assets:assets.length,bytes});
