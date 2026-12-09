// Run from repository root after merging the pinned portable hero source.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {buildHeadgear} from './m36-portable-headgear.mjs';
import {auditPortableGltf} from './hero-portable-export.mjs';
const [source='data/art-manifest',out]=process.argv.slice(2);
const load=name=>JSON.parse(readFileSync(join(source,name),'utf8'));
const head=load('hero-portable-head.gltf'),near=load('hero-portable-hair-near.gltf'),mid=load('hero-portable-hair-mid.gltf');
if(out)mkdirSync(out,{recursive:true});
for(const family of ['cloth','iron','conical'])for(const lod of ['near','mid']){
 const {doc,audit}=buildHeadgear(head,near,mid,family,lod),binary=auditPortableGltf(doc);
 if(binary.vertices!==audit.vertices||binary.triangles!==audit.triangles||binary.skinJoints!==0||binary.normalError>1e-6)throw Error('headgear binary regression');
 if(audit.triangles>(lod==='near'?2700:800)||audit.coverage.hairNear.uncovered||audit.coverage.hairMid.uncovered)throw Error('headgear budget or hair coverage');
 if(Object.values(audit.coverage).some(r=>r.minGapM<.001))throw Error('headgear ray clearance');
 console.log(JSON.stringify({...audit,binary}));
 if(out)writeFileSync(join(out,'m36-headgear-'+family+'-'+lod+'.gltf'),JSON.stringify(doc)+'\n',{flag:'wx'});
}
