/** Real Node/Git/filesystem regression using disposable synthetic repositories. */
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,copyFileSync,existsSync,rmSync,symlinkSync,renameSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url));
const root=realpathSync(mkdtempSync(join(tmpdir(),'m37-stage-check-')));
const entries=[{source:'data/art/native/m37-light-sampler.gd',destination:'scripts/m37-light-sampler.gd'},{source:'data/art/native/test_m37_native.gd',destination:'tests/test_m37_native.gd'},{source:'data/art/cinematic-lighting-v1.json',destination:'data/cinematic-lighting-v1.json'}];
const inputs=['godot/project.godot','godot/scripts/world.gd','godot/tests/test_golden_load.gd','godot/data/golden-v2-s42.json','godot/data/golden-height-v2-s42.bin'];
const put=(root,path,content)=>{const p=join(root,path);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,content);};
function git(root,...args){const r=spawnSync('git',['-C',root,...args],{encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr);return r.stdout.trim();}
function commit(root){git(root,'add','.');git(root,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','fixture');return git(root,'rev-parse','HEAD');}
function setup(name){
 const source=join(root,name,'source'),world=join(root,name,'world');mkdirSync(source,{recursive:true});mkdirSync(world,{recursive:true});git(source,'init','-q');git(world,'init','-q');
 for(const f of entries)put(source,f.source,'synthetic '+f.source+'\n');
 put(source,'data/art/native/m37-integration-package.json',JSON.stringify({schema:1,nativeFiles:entries}));
 for(const f of ['m37-stage-native.mjs','m37-stage-plan.mjs'])copyFileSync(join(here,f),join(source,'data/art/native',f));
 for(const p of inputs)put(world,p,'synthetic '+p+'\n');
 return {source,world,s:commit(source),w:commit(world)};
}
const dest=(f,i=0)=>join(f.world,'godot',entries[i].destination);
function run(f,{apply=false,s=f.s,w=f.w,world=f.world,extra=[]}={}){const r=spawnSync(process.execPath,[join(f.source,'data/art/native/m37-stage-native.mjs'),'--world-root='+world,'--source-commit='+s,'--world-commit='+w,...(apply?['--apply']:[]),...extra],{encoding:'utf8',timeout:30000});assert.ifError(r.error);return r;}
function success(r,status){assert.equal(r.status,0,r.stderr);const j=JSON.parse(r.stdout);assert.equal(j.status,status);assert.equal(j.visualAccepted,false);assert.equal(j.deviceAccepted,false);return j;}
function rejected(r,pattern){assert.notEqual(r.status,0);assert.match(r.stderr,pattern);}
function untouched(f){for(let i=0;i<entries.length;i++)assert.equal(existsSync(dest(f,i)),false);}
let checks=0;const scenario=(name,fn)=>{fn(setup(name));checks++;console.log(name+': PASS');};
try{
 scenario('dry-run',f=>{const j=success(run(f),'DRY_RUN');untouched(f);assert.equal(j.files.length,entries.length);for(let i=0;i<entries.length;i++)assert.equal(j.files[i].sha256,createHash('sha256').update(readFileSync(join(f.source,entries[i].source))).digest('hex'));});
 scenario('exclusive-apply',f=>{success(run(f,{apply:true}),'STAGED');for(let i=0;i<entries.length;i++)assert.deepEqual(readFileSync(dest(f,i)),readFileSync(join(f.source,entries[i].source)));assert.equal(git(f.world,'rev-parse','HEAD'),f.w);assert.equal(git(f.world,'status','--porcelain','--untracked-files=no'),'');rejected(run(f,{apply:true}),/Destination collision/);});
 scenario('last-file-collision',f=>{put(f.world,'godot/'+entries[2].destination,'keep');rejected(run(f,{apply:true}),/Destination collision/);assert.equal(existsSync(dest(f)),false);assert.equal(readFileSync(dest(f,2),'utf8'),'keep');});
 scenario('wrong-source-pin',f=>{rejected(run(f,{apply:true,s:'0'.repeat(40)}),/not clean or pinned/);untouched(f);});
 scenario('wrong-world-pin',f=>{rejected(run(f,{apply:true,w:'0'.repeat(40)}),/not clean or pinned/);untouched(f);});
 scenario('dirty-source',f=>{put(f.source,entries[0].source,'dirty');rejected(run(f,{apply:true}),/not clean or pinned/);untouched(f);});
 scenario('dirty-world',f=>{put(f.world,inputs[0],'dirty');rejected(run(f,{apply:true}),/not clean or pinned/);untouched(f);});
 scenario('tracked-collision',f=>{put(f.world,'godot/'+entries[0].destination,'tracked');f.w=commit(f.world);rejected(run(f,{apply:true}),/Destination collision/);assert.equal(readFileSync(dest(f),'utf8'),'tracked');});
 scenario('missing-world-input',f=>{rmSync(join(f.world,inputs[4]));f.w=commit(f.world);rejected(run(f,{apply:true}),/ENOENT|Git failed/);untouched(f);});
 scenario('symlink-destination',f=>{const other=join(root,'unrelated');writeFileSync(other,'keep');symlinkSync(other,dest(f));rejected(run(f,{apply:true}),/Destination collision/);assert.equal(readFileSync(other,'utf8'),'keep');});
 scenario('symlink-parent',f=>{const p=join(f.world,'godot','scripts'),q=join(f.world,'godot','other');renameSync(p,q);symlinkSync(q,p,'dir');f.w=commit(f.world);rejected(run(f,{apply:true}),/Unexpected file type|Unsafe\/missing destination parent/);assert.equal(existsSync(join(q,entries[0].destination.split('/').at(-1))),false);});
 scenario('same-checkout',f=>{rejected(run(f,{apply:true,world:f.source}),/Separate nonnested checkouts/);untouched(f);});
 scenario('duplicate-argument',f=>{rejected(run(f,{apply:true,extra:['--apply']}),/Unknown\/duplicate argument/);untouched(f);});
 console.log(JSON.stringify({suite:'M37 staging CLI',scenarios:checks,syntheticRepositories:true,visualAccepted:false,deviceAccepted:false}));
}finally{rmSync(root,{recursive:true,force:true});}
