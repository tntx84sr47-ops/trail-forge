import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {vertices,fitEyeProxy} from './fit_eye_proxy_core.mjs';

// Source affiliation, NOT final jaw weights. Mixed tissue must be authored in Blender.
export function oralAffiliation(proxy,binding) {
  const n=vertices(proxy).length;
  const blocks=binding.split(/^verts 0\s*$/m);
  if(blocks.length!==2 || !/^basemesh hm08\s*$/m.test(blocks[0])) throw Error('unsupported teeth binding');
  const rows=blocks[1].split(/\r?\n/).map(l=>l.split('#')[0].trim()).filter(Boolean).map(l=>l.split(/\s+/).map(Number));
  if(rows.length!==n)throw Error('binding count mismatch');
  const group=id=>id>=14992&&id<=15059?'lower':id>=15060&&id<=15127?'upper':null;
  const labels=rows.map(a=>{
    if(!a.every(Number.isFinite)||![1,9].includes(a.length))throw Error('invalid row');
    const ids=a.length===1?a:a.slice(0,3).filter((_,i)=>Math.abs(a[3+i])>1e-4);
    if(!ids.length||ids.some(id=>!Number.isInteger(id)||!group(id)))throw Error('unexpected dental helper');
    const s=new Set(ids.map(group));
    if(s.size!==1)throw Error('ambiguous source affiliation');
    return [...s][0];
  });
  const mixedFaces=[],mixedVertices=new Set(),crossEdges=new Set();
  let upperFaces=0,lowerFaces=0;
  proxy.split(/\r?\n/).filter(l=>/^f\s/.test(l)).forEach((l,i)=>{
    const ids=l.trim().split(/\s+/).slice(1).map(s=>Number(s.split('/')[0])-1);
    if(ids.length<3||ids.some(j=>!Number.isInteger(j)||j<0||j>=n))throw Error('invalid face');
    if(ids.every(j=>labels[j]==='upper'))upperFaces++;
    else if(ids.every(j=>labels[j]==='lower'))lowerFaces++;
    else{
      mixedFaces.push(i+1);
      for(let k=0;k<ids.length;k++){
        const a=ids[k],z=ids[(k+1)%ids.length];mixedVertices.add(a);
        if(labels[a]!==labels[z])crossEdges.add([Math.min(a,z),Math.max(a,z)].join(':'));
      }
    }
  });
  return {indexing:'vertex IDs zero-based OBJ order; face IDs one-based OBJ order; preserve until explicit correspondence',status:'source affiliation only; do not automatically assign rigid weights or delete connector faces',upperSourceVertices:labels.flatMap((v,i)=>v==='upper'?[i]:[]),lowerSourceVertices:labels.flatMap((v,i)=>v==='lower'?[i]:[]),upperFaces,lowerFaces,mixedFaces,mixedVertices:[...mixedVertices].sort((a,b)=>a-b),crossEdges:[...crossEdges].sort()};
}

function main(){
  const [input,sha,output]=process.argv.slice(2);
  if(!input||!sha||!output||process.argv.length!==5||!/^[a-f0-9]{64}$/i.test(sha)||existsSync(output))throw Error('usage: node fit_oral_proxy.mjs <full hm08 source-order OBJ> <SHA256> <fresh output dir>');
  const hash=(algo,b)=>createHash(algo).update(b).digest('hex');
  const data=readFileSync(input);
  if(hash('sha256',data)!==sha.toLowerCase())throw Error('input SHA256 mismatch');
  const base=vertices(data.toString('utf8'));
  const dir=join(dirname(fileURLToPath(import.meta.url)),'oral-source-intake');
  const pins=JSON.parse(readFileSync(join(dir,'SOURCE-PINS.json'),'utf8'));
  if(pins.source_commit!=='06e129ac920593f9f315e03d6d5b3f843504de7f'||pins.shared_base.git_blob!=='d26635e9326e3cca30778fd7b9c00062b03cce09')throw Error('source pin mismatch');
  const read=p=>{const x=readFileSync(join(dir,p)),rec=pins.files.find(a=>a.path===p);if(!rec||rec.size!==x.length||hash('sha1',Buffer.concat([Buffer.from('blob '+x.length+'\0'),x]))!==rec.sha)throw Error('asset pin mismatch '+p);return x;};
  const tooth='data/teeth/teeth_base/',tongue='data/tongue/tongue01/';
  const obj=read(tooth+'teeth_base.obj').toString('utf8'),bind=read(tooth+'teeth_base.mhclo').toString('utf8');
  const teeth=fitEyeProxy(base,obj,bind);
  const soft=fitEyeProxy(base,read(tongue+'tongue01.obj').toString('utf8'),read(tongue+'tongue01.mhclo').toString('utf8'));
  const affiliation=oralAffiliation(obj,bind);
  const files={'teeth.obj':teeth.obj,'tongue.obj':soft.obj,'teeth.png':read(tooth+'teeth.png'),'tongue01_diffuse.png':read(tongue+'tongue01_diffuse.png'),'oral-affiliation.json':JSON.stringify(affiliation,null,2)+'\n'};
  // Validate source material provenance as well; do not copy upstream shader semantics.
  read(tooth+'teeth.mhmat');read(tongue+'tongue01.mhmat');
  const receipt={status:'source-space fitted assets only; no jaw rig, occlusion, visual or runtime approval',inputSha256:sha.toLowerCase(),sourceOrder:'all 19158 hm08 IDs including helpers, caller supplies approved full morphed source',teeth:teeth.stats,tongue:soft.stats,hashes:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,hash('sha256',v)]))};
  mkdirSync(output);for(const [k,v] of Object.entries(files))writeFileSync(join(output,k),v);
  writeFileSync(join(output,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
}
main();
