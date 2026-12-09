#!/usr/bin/env node
/** Stage pinned native files into an existing private WORLD checkout, without overwrites.
 * Dry run by default; explicit --apply required. No commits or deployment. */
import {readFileSync,writeFileSync,realpathSync,lstatSync,unlinkSync} from 'node:fs';
import {resolve,join,dirname,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {stagePlan} from './m37-stage-plan.mjs';
const source=realpathSync(fileURLToPath(new URL('../../../',import.meta.url)));
const args={};let apply=false;
for(const a of process.argv.slice(2)){
 if(a==='--apply'&&!apply){apply=true;continue;}
 const m=/^--(world-root|source-commit|world-commit)=(.+)$/.exec(a);
 if(!m||Object.hasOwn(args,m[1]))throw Error('Unknown/duplicate argument '+a);
 args[m[1]]=m[2];
}
for(const k of ['source-commit','world-commit'])if(!/^[0-9a-f]{40}$/.test(args[k]??''))throw Error('Full SHA required: '+k);
if(!args['world-root'])throw Error('Private WORLD checkout required');
const world=realpathSync(resolve(args['world-root']));
function inside(a,b){const r=relative(a,b);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith('../')&&!r.startsWith('..\\'));}
if(inside(source,world)||inside(world,source))throw Error('Separate nonnested checkouts required');
function git(cwd,a){const r=spawnSync('git',['-C',cwd,...a],{timeout:30000,maxBuffer:32*1024*1024});if(r.error||r.status!==0)throw Error('Git failed: '+a.join(' '));return r.stdout;}
function pin(cwd,sha){
 if(realpathSync(git(cwd,['rev-parse','--show-toplevel']).toString().trim())!==cwd||git(cwd,['rev-parse','HEAD']).toString().trim()!==sha||git(cwd,['status','--porcelain','--untracked-files=no']).length)throw Error('Checkout not clean or pinned: '+cwd);
}
function pinnedFile(cwd,sha,path){
 const p=join(cwd,path);if(realpathSync(p)!==p||!lstatSync(p).isFile())throw Error('Unexpected file type '+path);
 const b=readFileSync(p);if(!b.equals(git(cwd,['show',sha+':'+path])))throw Error('Pinned bytes mismatch '+path);return b;
}
function absent(path){try{lstatSync(path);return false;}catch(e){if(e.code==='ENOENT')return true;throw e;}}
const s=args['source-commit'],w=args['world-commit'];pin(source,s);pin(world,w);
for(const p of ['godot/project.godot','godot/scripts/world.gd','godot/tests/test_golden_load.gd','godot/data/golden-v2-s42.json','godot/data/golden-height-v2-s42.bin'])pinnedFile(world,w,p);
const manifest=JSON.parse(pinnedFile(source,s,'data/art/native/m37-integration-package.json'));
const plan=stagePlan(manifest).map(f=>{
 const path=join(world,f.destination),parent=dirname(path);
 if(realpathSync(parent)!==parent||!lstatSync(parent).isDirectory())throw Error('Unsafe/missing destination parent '+parent);
 if(!absent(path)||git(world,['ls-files','--',f.destination]).length)throw Error('Destination collision '+f.destination);
 const bytes=pinnedFile(source,s,f.source);return {...f,path,bytes,sha256:createHash('sha256').update(bytes).digest('hex')};
});
const created=[];
if(apply){
 try{
  pin(source,s);pin(world,w);
  for(const f of plan){
   if(realpathSync(dirname(f.path))!==dirname(f.path))throw Error('Destination parent changed');
   writeFileSync(f.path,f.bytes,{flag:'wx'});created.push(f);
  }
  for(const f of created)if(!readFileSync(f.path).equals(f.bytes))throw Error('Staged bytes changed');
 }catch(e){
  for(const f of created.reverse()){try{if(realpathSync(f.path)===f.path&&readFileSync(f.path).equals(f.bytes))unlinkSync(f.path);}catch{}}
  throw e;
 }
}
console.log(JSON.stringify({status:apply?'STAGED':'DRY_RUN',source_commit:s,world_commit:w,files:plan.map(({source,destination,sha256})=>({source,destination,sha256})),visualAccepted:false,deviceAccepted:false},null,2));
