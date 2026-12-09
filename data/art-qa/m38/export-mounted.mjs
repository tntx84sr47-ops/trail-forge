import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {composeActors,inspectAssembly} from './compose-actors.mjs';
import {mountSnapshot} from './mount-snapshot.mjs';
const here=dirname(fileURLToPath(import.meta.url)),read=n=>JSON.parse(readFileSync(resolve(here,n),'utf8'));
const a=read('actor-assembly-pins.json'), m=read('mounted-study-pins.json');
const [actorRoot,riderRoot,out]=process.argv.slice(2);
if(!out)throw Error('Usage: node export-mounted.mjs <pinned actor checkout> <pinned rider checkout> <new output directory>');
function pinned(root,path,sha){const full=resolve(root,path),bytes=readFileSync(full);if(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!==sha)throw Error('source changed: '+path);return {full,bytes};}
const input={};for(const k of ['body','head','eyes','hairMid','horseMid']){const p=a.pins[k];input[k]=JSON.parse(pinned(actorRoot,p.file,p.gitBlobSha).bytes.toString('utf8'));}
const modulePath=k=>pathToFileURL(pinned(riderRoot,m.sources[k].path,m.sources[k].sha).full).href;
const {createMountedPilot}=await import(modulePath('pilot')), {buildMountedTack}=await import(modulePath('tack'));
const catalog=JSON.parse(pinned(riderRoot,m.sources.catalog.path,m.sources.catalog.sha).bytes.toString('utf8'));
const body=input.body,horse=input.horseMid,pilot=createMountedPilot(horse,Buffer.from(horse.buffers[0].uri.split(',')[1],'base64'),body);
const base=composeActors({body,head:input.head,eyes:input.eyes,hair:input.hairMid,horse},'mid');
const builds=[];
for(const {gait,phase,tackTriangles,...expected} of m.cases){
 const p=pilot.pose(gait,phase),tack=buildMountedTack(p,catalog,m.worn,{adult:true,tamed:true,detail:'mid'});
 const d=mountSnapshot(base,body,horse,p,tack,b=>Buffer.from(b).toString('base64'));
 if(JSON.stringify(inspectAssembly(d))!==JSON.stringify(expected)||d.extras.tackTriangles!==tackTriangles)throw Error('snapshot structure regression '+gait+' '+phase);
 builds.push([gait.toLowerCase()+'-'+Math.round(phase*100)+'.gltf',JSON.stringify(d)]);
}
mkdirSync(resolve(out),{recursive:false});
for(const [name,data] of builds)writeFileSync(resolve(out,name),data,{flag:'wx'});
writeFileSync(resolve(out,'mounted-audit.json'),JSON.stringify(m,null,2)+'\n',{flag:'wx'});
console.log('Exported '+builds.length+' static studies. No dynamic tack or runtime approval.');
