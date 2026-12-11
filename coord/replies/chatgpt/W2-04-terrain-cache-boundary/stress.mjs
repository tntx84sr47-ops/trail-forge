import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const [mode='base',tier='high',seedRaw='42',mapId='moontrail']=process.argv.slice(2),seed=+seedRaw;
const original=readFileSync(new URL('../w204-adopt/game/assets/terrain-worker-BkJULXgd.js',import.meta.url),'utf8');
const code=mode==='base'?original:readFileSync(new URL('./worker-fixed.js',import.meta.url),'utf8');
function worker(code,delta=null){let out;const self={postMessage:(data,transfer=[])=>{out=structuredClone(data,{transfer});}};new Function('self','performance',code)(self,performance);self.onmessage({data:{type:'init',seed,mapId,tier,half:1100,delta}});return m=>{out=undefined;self.onmessage({data:m});assert(out&&out.type==='built'&&out.id===m.id);return out;};}
const fields=['xs','zs','pos','nor','uv','splat','tint'];
const hash=m=>Object.fromEntries(fields.map(k=>[k,createHash('sha256').update(Buffer.from(m[k].buffer,m[k].byteOffset,m[k].byteLength)).digest('hex')]));
function delta(rev){const b=Buffer.alloc(578);for(let z=1;z<16;z++)for(let x=1;x<16;x++)b.writeInt16LE(rev%2?120:80,(z*17+x)*2);const s=b.toString('base64'),tiles={};for(let z=-20;z<20;z++)for(let x=-20;x<20;x++)tiles[`${x},${z}`]=s;return {v:1,base:2,rev,tiles};}
const route=[];for(let j=0;j<7;j++)for(let i=0;i<7;i++)route.push([(j%2?6-i:i)*320-960,j*320-960]);route.push([0,0]);
const persistent=worker(code);let misses=0,failures=0,id=0;const rows=[];let cx=0,cz=0,currentDelta=null;
function run(message,compare){const b=persistent({...message,id:++id});const before=misses;misses+=b.misses;const crossing=Math.floor(before/300000)!==Math.floor(misses/300000);let comparison=null;if(compare||crossing){const f=worker(original,currentDelta)({type:'build',id:1,cx,cz});const a=hash(b.mesh),ref=hash(f.mesh);const mismatch=fields.filter(k=>a[k]!==ref[k]);let badVertices=0,maxYError=0;for(let j=1;j<b.mesh.pos.length;j+=3){const d=Math.abs(b.mesh.pos[j]-f.mesh.pos[j]);if(d>0)badVertices++;maxYError=Math.max(maxYError,d);}comparison={mismatch,badVertices,maxYError,hash:a,fresh:ref};if(mismatch.length)failures++;}const row={mode,tier,seed,mapId,id,kind:message.type,cx,cz,rev:currentDelta?.rev??0,hits:b.hits,misses:b.misses,totalMisses:misses,crossing,ms:b.ms,n:b.mesh.n,comparison};rows.push(row);console.log(JSON.stringify(row));}
for(let i=0;i<route.length;i++){[cx,cz]=route[i];run({type:'build',cx,cz},i===0||i===route.length-1);}
for(let rev=1;rev<=18;rev++){currentDelta=delta(rev);run({type:'delta',delta:currentDelta},true);}
console.log(JSON.stringify({mode,tier,seed,mapId,builds:rows.length,misses,failures,compared:rows.filter(r=>r.comparison).length}));
