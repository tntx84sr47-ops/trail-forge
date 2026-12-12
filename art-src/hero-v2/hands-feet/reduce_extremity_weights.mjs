// H07 offline authoring gate; H10 owns mapping and actual rig/pose matrices.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const PIN='764631f9984b6bca1eec6668e2ec0ecfa880864e';
const fail=s=>{throw Error(s)};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const ordered=row=>row.slice().sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:0));
const normalize=row=>{const sum=row.reduce((s,x)=>s+x[1],0);if(!(sum>0&&finite(sum)))fail('invalid sum');return row.map(([n,w])=>[n,w/sum])};
function skin(p,row,mat){
 const v=[0,0,0];for(const [n,w] of row){
  if(!Object.hasOwn(mat,n))fail('missing pose matrix '+n);
  const m=mat[n];if(!Array.isArray(m)||m.length!==12||!m.every(finite))fail('invalid matrix '+n);
  for(let k=0;k<3;k++)v[k]+=w*(m[k*4]*p[0]+m[k*4+1]*p[1]+m[k*4+2]*p[2]+m[k*4+3]);
 }if(!v.every(finite))fail('nonfinite deformation');return v
}
// Enumerate at most C(7,4)=35 supports for the pinned reference; no arbitrary new weights.
// Prefer a feasible candidate with lowest worst pose error, then retained mass, then stable order.
function selectSupport(sorted,pos,source,poses,maxDroppedMass,mode){
 const baseline=sorted.slice(0,4);
 if(mode==='strongest' || sorted.length<=4)return baseline;
 if(sorted.length>7)fail('unsupported influence count');
 const expected=poses.map(p=>skin(pos,source,p.source));
 let best=null;
 function score(support){
  const chosen=new Set(support.map(x=>x[0]));
  const mass=sorted.filter(x=>!chosen.has(x[0])).reduce((s,x)=>s+x[1],0);
  const row=normalize(support);
  let error=0;
  for(let i=0;i<poses.length;i++){const q=skin(pos,row,poses[i].target);error=Math.max(error,Math.hypot(...q.map((x,k)=>x-expected[i][k])))}
  const feasible=mass<=maxDroppedMass;
  const candidate={support,mass,error,feasible};
  if(!best || (feasible&&!best.feasible) || (feasible===best.feasible && (feasible ? (error<best.error-1e-12 || (Math.abs(error-best.error)<=1e-12&&mass<best.mass-1e-12)) : mass<best.mass-1e-12)))best=candidate;
 }
 function visit(start,picked){if(picked.length===4){score(picked);return}for(let i=start;i<=sorted.length-(4-picked.length);i++)visit(i+1,[...picked,sorted[i]])}
 visit(0,[]);return best.support
}
export function reduce(reference,positions,config){
 const {mapping,poses,maxErrorMetres,maxDroppedMass,approvalRef,mode='strongest'}=config;
 if(!['strongest','pose-aware'].includes(mode))fail('invalid reduction mode');
 if(!mapping||typeof mapping!=='object'||!Array.isArray(poses)||!poses.length||!finite(maxErrorMetres)||maxErrorMetres<0||!finite(maxDroppedMass)||maxDroppedMass<0||maxDroppedMass>1||typeof approvalRef!=='string'||!approvalRef.trim())fail('explicit H10 mapping, pose matrices, thresholds and approval reference required');
 const poseNames=new Set();for(const p of poses){if(typeof p.name!=='string'||!p.name||poseNames.has(p.name)||!p.source||!p.target)fail('invalid or duplicate pose');poseNames.add(p.name)}
 const all=new Set(reference.vertexInfluences.flatMap(([,row])=>row.map(([n])=>n)));
 if(Object.keys(mapping).length!==all.size||[...all].some(n=>!Object.hasOwn(mapping,n)||typeof mapping[n]!=='string'||!mapping[n].trim()))fail('every source/boundary bone needs explicit target mapping');
 const rows=[],rejected=[],seen=new Set();let maxError=0,maxMass=0,changed=0;const poseStats=poses.map(p=>({name:p.name,maxErrorMetres:0,sumSquared:0,overLimit:0}));
 for(const [id,raw] of reference.vertexInfluences){
  const pos=positions[id];if(!Number.isInteger(id)||id<0||seen.has(id)||!Array.isArray(pos)||pos.length!==3||!pos.every(finite)||!Array.isArray(raw)||!raw.length||raw.some(x=>!Array.isArray(x)||x.length!==2||!finite(x[1])||x[1]<=0)||new Set(raw.map(x=>x[0])).size!==raw.length)fail('invalid source row '+id);seen.add(id);
  const source=normalize(raw),aggregated=new Map();for(const [n,w] of source){const k=mapping[n];aggregated.set(k,(aggregated.get(k)||0)+w)}
  const sorted=ordered([...aggregated]),support=selectSupport(sorted,pos,source,poses,maxDroppedMass,mode),chosen=new Set(support.map(x=>x[0])),dropped=sorted.filter(x=>!chosen.has(x[0])).reduce((s,x)=>s+x[1],0),row=normalize(support);let worst=0,poseName='';
  for(let i=0;i<poses.length;i++){const p=poses[i],a=skin(pos,source,p.source),b=skin(pos,row,p.target),err=Math.hypot(...a.map((x,k)=>x-b[k]));if(!finite(err))fail('invalid error');const st=poseStats[i];st.maxErrorMetres=Math.max(st.maxErrorMetres,err);st.sumSquared+=err*err;st.overLimit+=err>maxErrorMetres;if(err>worst){worst=err;poseName=p.name}}
  if(raw.length!==row.length||source.some(([n,w])=>!row.some(([k,v])=>k===n&&Math.abs(v-w)<1e-12)))changed++;
  maxError=Math.max(maxError,worst);maxMass=Math.max(maxMass,dropped);
  if(dropped>maxDroppedMass||worst>maxErrorMetres)rejected.push({id,droppedMass:dropped,worstErrorMetres:worst,worstPose:poseName});
  rows.push([id,row]);
 }
 if(!rows.length)fail('empty reference');
 const pass=rejected.length===0;
 return {pass,rows:pass?rows:null,receipt:{approvalRef,mode,vertices:rows.length,changed,maxErrorMetres:maxError,maxDroppedMass:maxMass,limits:{maxErrorMetres,maxDroppedMass},poseStats:poseStats.map(({sumSquared,...p})=>({...p,rmsErrorMetres:Math.sqrt(sumSquared/rows.length)})),rejected}};
}
function git(b){return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')}
function sha(b){return createHash('sha256').update(b).digest('hex')}
function cli(){
 const [refPath,posPath,configPath,out]=process.argv.slice(2);
 if(!out||process.argv.length!==6)fail('usage: node reduce_extremity_weights.mjs EXTREMITY-BIND-REFERENCE.json POSITIONS_METRES.json H10_CONFIG.json NEW_RESULT.json');
 const raw=readFileSync(refPath),pos=readFileSync(posPath),cfg=JSON.parse(readFileSync(configPath,'utf8'));
 if(git(raw)!==PIN||cfg.positionsSha256!==sha(pos))fail('reference or approved position hash mismatch');
 const result=reduce(JSON.parse(raw),JSON.parse(pos),cfg);
 writeFileSync(out,JSON.stringify({...result,referenceBlob:PIN,positionsSha256:sha(pos),status:result.pass?'candidate weights; independent pose/contact review required':'REJECTED; no candidate weights emitted'},null,2)+'\n',{flag:'wx'});
 if(!result.pass)process.exitCode=1;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))cli();
