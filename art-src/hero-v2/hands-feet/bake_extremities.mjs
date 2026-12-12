// H07 source authoring: bake explicitly selected shape adjustments BEFORE retopology/rigging.
// No gameplay morphs, bones, sockets or scene changes. Requires approved H02 input.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const BASE='d26635e9326e3cca30778fd7b9c00062b03cce09';
const PIN='a8bc2d54ff0ac92e78ff71431b1023eda42bf482';
const PREFIX='makehuman/data/targets/';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const fail=s=>{throw Error(s)};
export function obj(text){
 const lines=text.split('\n'),positions=[],slots=[],body=[];
 let group='';
 for(let i=0;i<lines.length;i++){
  const t=lines[i].trim().split(/\s+/);
  if(t[0]==='v'){if(t.length!==4)fail('invalid vertex');const p=t.slice(1).map(Number);if(!p.every(finite))fail('nonfinite vertex');positions.push(p);slots.push(i)}
  if(t[0]==='g')group=t.slice(1).join(' ');
  if(t[0]==='f'&&group==='body'){const f=t.slice(1).map(x=>Number(x.split('/')[0])-1);if(f.length<3||f.some(x=>!Number.isInteger(x)||x<0))fail('bad body face');for(let j=1;j<f.length-1;j++)body.push([f[0],f[j],f[j+1]])}
 }
 if(!positions.length||!body.length||body.flat().some(x=>x>=positions.length))fail('missing/invalid body');
 return {lines,positions,slots,body};
}
export function target(text,count){
 const map=new Map();
 for(const row of text.split('\n')){
  const s=row.split('#')[0].trim();if(!s)continue;
  const t=s.split(/\s+/);if(t.length!==4||!/^\d+$/.test(t[0]))fail('bad target row');
  const [i,...v]=t.map(Number);
  if(i>=count||map.has(i)||!v.every(finite))fail('invalid/duplicate source ID '+i);
  map.set(i,v)
 }
 if(!map.size)fail('empty target');
 return map
}
export function plan(manifest,weights){
 if(manifest.source_commit!==PIN||manifest.base_mesh?.git_blob!==BASE)fail('source manifest mismatch');
 const known=new Map();
 for(const e of manifest.files){
  if(!e.path.endsWith('.target'))continue;
  if(!/^makehuman\/data\/targets\/(?:armslegs\/[lr]-(?:hand-fingers-(?:diameter|distance|length)|foot-scale-(?:depth|horiz))|measure\/measure-(?:ankle|wrist)-circ)-(?:incr|decr)\.target$/.test(e.path)||!/^[a-f0-9]{40}$/.test(e.git_blob)||!Number.isSafeInteger(e.bytes)||e.bytes<1)fail('invalid manifest entry');
  const stem=e.path.slice(PREFIX.length).replace(/-(incr|decr)\.target$/,'');const sign=e.path.endsWith('-incr.target')?'incr':'decr';
  const pair=known.get(stem)||{};if(pair[sign])fail('duplicate manifest entry');pair[sign]=e;known.set(stem,pair)
 }
 if(known.size!==12||[...known.values()].some(p=>!p.incr||!p.decr))fail('incomplete target bank');
 if(!weights||Array.isArray(weights)||typeof weights!=='object'||!Object.keys(weights).length)fail('explicit weights required');
 const selected=[];
 for(const [stem,w] of Object.entries(weights).sort(([a],[b])=>a.localeCompare(b))){
  if(!known.has(stem)||!finite(w)||Math.abs(w)>1)fail('invalid weight '+stem);
  if(w!==0)selected.push({entry:known.get(stem)[w>0?'incr':'decr'],weight:Math.abs(w),stem})
 }
 if(!selected.length)fail('no active shape changes');
 return selected
}
function normal(p,a,b,c){
 const u=p[b].map((x,i)=>x-p[a][i]),v=p[c].map((x,i)=>x-p[a][i]);
 return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
}
export function bake(baseText,inputText,selected){
 const base=obj(baseText),input=obj(inputText);
 // Preserve every non-position record, including face/UV order and group IDs.
 const skip=new Set(base.slots);
 if(base.lines.length!==input.lines.length||base.slots.length!==input.slots.length||base.slots.some((x,i)=>x!==input.slots[i])||base.lines.some((x,i)=>!skip.has(i)&&x!==input.lines[i]))fail('input not exact source topology/record layout');
 const positions=input.positions.map(p=>p.slice()),affected=new Set();
 for(const {deltas,weight} of selected){
  if(!finite(weight)||weight<=0||weight>1)fail('invalid selected weight');
  for(const [i,d] of deltas){if(!positions[i]||d.length!==3||!d.every(finite))fail('bad delta');affected.add(i);for(let k=0;k<3;k++)positions[i][k]+=weight*d[k]}
 }
 let maxShift=0,changed=0;
 for(const i of affected){const p=positions[i];if(!p.every(finite))fail('nonfinite output');const shift=Math.hypot(...p.map((x,k)=>x-input.positions[i][k]));if(shift>0){changed++;maxShift=Math.max(maxShift,shift);const suffix=input.lines[input.slots[i]].endsWith('\r')?'\r':'';input.lines[input.slots[i]]='v '+p.map(x=>x.toFixed(9)).join(' ')+suffix}}
 if(!changed)fail('no net shape change');
 // Measure the serialized coordinates (not the unrounded values).
 const output=input.lines.join('\n'),round=obj(output);let inspected=0,degenerate=0,flipped=0;
 for(const f of input.body){if(!f.some(i=>affected.has(i)))continue;inspected++;const n=normal(input.positions,...f),m=normal(round.positions,...f),a=Math.hypot(...n),b=Math.hypot(...m);if(a>1e-10&&b<=1e-10)degenerate++;if(a>1e-10&&b>1e-10&&n.reduce((s,x,i)=>s+x*m[i],0)<=0)flipped++}
 if(degenerate||flipped)fail('new degenerate/nonpositive-normal body triangles: '+degenerate+'/'+flipped);
 return {output,receipt:{vertices:positions.length,bodyTriangles:input.body.length,affectedSourceIds:affected.size,changedSourceIds:changed,maxShiftRawUnits:maxShift,inspectedBodyTriangles:inspected,newDegenerate:degenerate,nonpositiveNormalDot:flipped}}
}
function hash(b,alg='sha256'){return createHash(alg).update(b).digest('hex')}
function git(b){return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')}
function cli(){
 const [root,basePath,inputPath,recipePath,outDir]=process.argv.slice(2);
 if(!outDir||process.argv.length!==7)fail('usage: node bake_extremities.mjs SOURCE_INTAKE BASE_OBJ APPROVED_INPUT_OBJ RECIPE_JSON NEW_OUTPUT_DIR');
 const raw=readFileSync(basePath),input=readFileSync(inputPath),recipe=JSON.parse(readFileSync(recipePath,'utf8')),manifest=JSON.parse(readFileSync(join(root,'SOURCE-PINS.json'),'utf8'));
 if(git(raw)!==BASE||hash(input)!==recipe.inputSha256||typeof recipe.approvalRef!=='string'||!recipe.approvalRef.trim())fail('base/input pin or explicit approval reference missing');
 const selected=plan(manifest,recipe.weights).map(s=>{const b=readFileSync(join(root,s.entry.path));if(b.length!==s.entry.bytes||git(b)!==s.entry.git_blob)fail('target pin mismatch '+s.entry.path);return {...s,deltas:target(b.toString('utf8'),obj(raw.toString('utf8')).positions.length)}});
 const result=bake(raw.toString('utf8'),input.toString('utf8'),selected);
 mkdirSync(outDir); // must not exist: no overwrite
 writeFileSync(join(outDir,'joined-source.obj'),result.output,{flag:'wx'});
 writeFileSync(join(outDir,'receipt.json'),JSON.stringify({...result.receipt,approvalRef:recipe.approvalRef,inputSha256:hash(input),baseGitBlob:BASE,targets:selected.map(({entry,weight})=>({path:entry.path,gitBlob:entry.git_blob,weight})),outputSha256:hash(result.output),status:'source-space authoring only; re-fit rig, UV, contact and review required'},null,2)+'\n',{flag:'wx'});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli();
