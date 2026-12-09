// node data/art-manifest/npc-corner-audit-m3p.mjs [--strict]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMesh,prepareEye,surfacePairs} from './npc-eye-surface-m3l.mjs';
import {gazeEye,cameraView,gazeGrid,cameraGrid} from './npc-gaze-replay-m3o.mjs';
import {witnessGrid} from './npc-eye-leak-witness-m3p.mjs';
import {cornerCorrect} from './npc-corner-correct-m3p.mjs';
import {certifyFaceMorphs} from './npc-facial-repair.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
const a=readMesh(read('./hero-portable-head.gltf'),0),b=readMesh(read('./hero-portable-head-repaired.gltf'),0),e=read('./hero-portable-eyes.gltf'),eyes=e.nodes.map(n=>({eye:readMesh(e,n.mesh,n.translation),pivot:n.translation}));
const holdG=[[-23,0],[23,0],[-12,-8],[12,-8],[-18,9],[18,9],[0,-14],[0,14]],holdC=[[-35,0],[35,0],[-20,-12],[20,-12],[0,20],[0,-20]];
const grid=(h,g,c,n)=>witnessGrid(h,eyes,gazeEye,cameraView,g,c,n);
const seed=grid(b,gazeGrid,cameraGrid,128);
const summary=rows=>({cases:rows.length,leaks:rows.filter(x=>x.witnesses.length).length,pixels:rows.reduce((s,x)=>s+x.witnesses.length,0),max:Math.max(...rows.map(x=>x.witnesses.length/x.covered))});
function contact(h){let added=0,removed=0,regressed=0;for(const {eye,pivot} of eyes)for(const gaze of gazeGrid){const q=prepareEye(gazeEye(eye,pivot,...gaze));for(const z of [0,.25,.5,.75,1]){const p=surfacePairs(b,q,[z,z,0]).pairs,k=surfacePairs(h,q,[z,z,0]).pairs;const n=[...k].filter(x=>!p.has(x)).length;added+=n;removed+=[...p].filter(x=>!k.has(x)).length;regressed+=+(n>0);}}return {cases:70,added,removed,regressed};}
const settings=[{depth:.00025,rings:5,outward:.2},{depth:.00025,rings:5,outward:0},{depth:.0002,rings:3,outward:.5}];
const variants=[{id:'M3k',head:b,moved:0},...settings.map(s=>({id:JSON.stringify(s),...cornerCorrect(b,seed,s)}))];
const results=variants.map(o=>{const h=o.head;assert.deepEqual(h.p,b.p);assert.deepEqual(h.ix,b.ix);assert.deepEqual(h.d[2],b.d[2]);const cert=certifyFaceMorphs(a.p,a.ix,h.d);assert.ok(cert.certified);return {id:o.id,moved:o.moved,cert,fit:summary(grid(h,gazeGrid,cameraGrid,128)),finer:summary(grid(h,gazeGrid,cameraGrid,256)),held:summary(grid(h,holdG,holdC,128)),contact:contact(h)};});
const approved=results.slice(1).filter(r=>r.cert.certified&&r.fit.pixels===0&&r.finer.pixels===0&&r.held.pixels===0&&r.contact.added===0);
console.log(JSON.stringify({seed:summary(seed),results,approved:approved.map(r=>r.id)},null,2));
if(process.argv.includes('--strict')&&!approved.length)process.exitCode=1;
