// H15 G1: release preflight for three distinct gameplay exports, not runtime LOD selection.
import {readFileSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {check,parseGLB} from './h15-budget.mjs';
const tiers=['high','medium','low'];
const costKeys=['triangles','vertices','draws','joints','edge','textureBytes','morphBytes','morphTargets'];
const sha=b=>createHash('sha256').update(b).digest('hex');
function need(ok,msg){if(!ok)throw Error(msg);}
export function checkSet(manifest,load){
 need(manifest?.schema==='hero-lod-set/1','unknown manifest schema');
 need(typeof manifest.character==='string'&&/^[a-z0-9-]{1,48}$/.test(manifest.character),'invalid character id');
 need(manifest.tiers&&Object.keys(manifest.tiers).sort().join(',')==='high,low,medium','exactly high, medium, low required');
 const results=[],seenFiles=new Set(),seenHashes=new Set(),issues=[];
 for(const tier of tiers){
  const entry=manifest.tiers[tier];
  need(entry&&typeof entry.file==='string'&&/^[a-zA-Z0-9_-]+\.glb$/.test(entry.file),'invalid GLB filename: '+tier);
  need(typeof entry.sha256==='string'&&/^[0-9a-f]{64}$/.test(entry.sha256),'invalid SHA256: '+tier);
  need(!seenFiles.has(entry.file)&&!seenHashes.has(entry.sha256),'duplicate LOD export: '+tier);
  seenFiles.add(entry.file);seenHashes.add(entry.sha256);
  const bytes=load(entry.file);need(sha(bytes)===entry.sha256,'SHA256 mismatch: '+tier);
  const budget=check(bytes,tier),{j}=parseGLB(bytes);
  const named=new Set();
  for(const id of new Set((j.nodes||[]).filter(n=>n.mesh!==undefined).map(n=>n.mesh))){const mesh=j.meshes[id],names=mesh.extras?.targetNames;if(names===undefined)continue;need(Array.isArray(names)&&names.every(n=>typeof n==='string'&&n.length>0)&&new Set(names).size===names.length,'invalid morph names: '+tier);need(mesh.primitives.every(p=>(p.targets||[]).length===names.length),'morph name count mismatch: '+tier);for(const n of names)named.add(n);}
  const required=entry.requiredMorphs;need(Array.isArray(required)&&required.every(n=>typeof n==='string'&&n.length>0)&&new Set(required).size===required.length,'explicit requiredMorphs array required: '+tier);
  for(const name of required)if(!named.has(name))issues.push({tier,reason:'missing required morph',name});
  for(const v of budget.violations)issues.push({tier,reason:'budget',...v});
  results.push({tier,file:entry.file,sha256:entry.sha256,stats:budget.stats,requiredMorphs:required,namedMorphs:[...named].sort()});
 }
 for(let i=1;i<results.length;i++){
  const prev=results[i-1],cur=results[i];
  for(const k of costKeys)if(cur.stats[k]>prev.stats[k])issues.push({tier:cur.tier,reason:'cost increased versus '+prev.tier,key:k,actual:cur.stats[k],previous:prev.stats[k]});
  if(!costKeys.some(k=>cur.stats[k]<prev.stats[k]))issues.push({tier:cur.tier,reason:'no measured budget reduction versus '+prev.tier});
 }
 return {schema:'hero-lod-receipt/1',character:manifest.character,pass:issues.length===0,results,issues,limitations:['logical authoring budgets only','requiredMorphs are caller-declared, not expression/identity proof','Khronos, rig rest, device and visual acceptance separate']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)try{
 const file=process.argv[2],manifest=JSON.parse(readFileSync(file,'utf8'));
 const result=checkSet(manifest,name=>{const p=join(dirname(file),name);need(lstatSync(p).isFile(),'regular GLB file required');return readFileSync(p);});
 console.log(JSON.stringify(result,null,2));if(!result.pass)process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=2;}
