// Offline animated glTF review clips. Deliberately separate from runtime vertex streaming.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {composeActors,inspectAssembly} from './compose-actors.mjs';
import {mountSnapshot} from './mount-snapshot.mjs';
import {createMountedStream} from './mounted-stream.mjs';
import {bakeMountedReview} from './bake-mounted-review.mjs';
const here=dirname(fileURLToPath(import.meta.url)),read=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const a=read('actor-assembly-pins.json'),m=read('mounted-study-pins.json'),reference=read('animated-mounted-audit.json');
const [actorRoot,riderRoot,out,mode='uniform']=process.argv.slice(2);
if(!['uniform','compact'].includes(mode))throw Error('unknown mode');
const compact=mode==='compact',selected=compact?read('compact-mounted-audit.json'):null;
if(!out)throw Error('Usage: node export-animated-mounted.mjs <actor checkout> <rider checkout> <fresh output directory> [uniform|compact]');
function pinned(root,path,sha){
 const full=resolve(root,path),bytes=readFileSync(full);
 if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!==sha)throw Error('source changed '+path);
 return {full,bytes};
}
const input={};
for(const k of ['body','head','eyes','hairMid','horseMid']){const p=a.pins[k];input[k]=JSON.parse(pinned(actorRoot,p.file,p.gitBlobSha).bytes.toString('utf8'));}
const mod=k=>import(pathToFileURL(pinned(riderRoot,m.sources[k].path,m.sources[k].sha).full).href);
const {createMountedPilot}=await mod('pilot'),{buildMountedTack}=await mod('tack');
const catalog=JSON.parse(pinned(riderRoot,m.sources.catalog.path,m.sources.catalog.sha).bytes.toString('utf8'));
const body=input.body,horse=input.horseMid,pilot=createMountedPilot(horse,Buffer.from(horse.buffers[0].uri.split(',')[1],'base64'),body),stream=createMountedStream(pilot,buildMountedTack,catalog,m.worn);
const base=composeActors({body,head:input.head,eyes:input.eyes,hair:input.hairMid,horse},'mid');
const builds=[],results=[];
for(const gait of ['Walk','Trot','Canter','Gallop']){
 const original=horse.animations.find(x=>x.name===gait),duration=horse.accessors[original.samplers[0].input].max[0];
 const plan=selected?.results.find(x=>x.gait===gait);
 const r=bakeMountedReview(base,body,horse,stream,gait,duration,mountSnapshot,b=>Buffer.from(b).toString('base64'),plan?.intervals??32,plan?{phases:plan.phases,compact:true}:{});
 const stat=inspectAssembly(r.doc),actual={...r.audit,bufferBytes:stat.bufferBytes,triangles:stat.triangles};
 const expected=compact?Object.fromEntries(Object.entries(plan).filter(([k])=>Object.hasOwn(actual,k))):reference.results.find(x=>x.gait===gait&&x.steps===32);
 for(const [k,v] of Object.entries(expected))if(typeof v==='number'?Math.abs(actual[k]-v)>1e-7*Math.max(1,Math.abs(v)):actual[k]!==v)throw Error('audit regression '+gait+' '+k);
 if(stat.joints.join()!=='44,19'||stat.animations.length!==1)throw Error('bad rigs');
 results.push(actual);builds.push([gait.toLowerCase()+'-mounted-review.gltf',JSON.stringify(r.doc)]);
}
mkdirSync(resolve(out),{recursive:false});
for(const [name,data] of builds)writeFileSync(resolve(out,name),data,{flag:'wx'});
writeFileSync(resolve(out,'animated-mounted-audit.json'),JSON.stringify({studyOnly:true,mode,results},null,2)+'\n',{flag:'wx'});
console.log('Exported four '+mode+' animated review clips; not runtime budget.');
