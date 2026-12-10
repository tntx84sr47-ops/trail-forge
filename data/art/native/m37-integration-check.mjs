/** Local integration preflight. Run from any directory with Node >=20.
 * Read-only; no Godot installation or device claims. */
import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve,relative,isAbsolute} from 'node:path';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const manifest=JSON.parse(readFileSync(new URL('./m37-integration-package.json',import.meta.url),'utf8'));
function inside(base,path){
 if(typeof path!=='string'||!path||isAbsolute(path))throw Error('Invalid relative path');
 const result=resolve(base,path),r=relative(base,result);
 if(!r||r==='..'||r.startsWith('../')||r.startsWith('..\\')||isAbsolute(r))throw Error('Path outside package');
 return result;
}
const destinations=new Set(),sources=new Set();
for(const f of manifest.nativeFiles){
 const src=inside(root,f.source),dst=inside(resolve(root,'godot'),f.destination);
 if(sources.has(src)||destinations.has(dst)||!existsSync(src))throw Error('Missing or duplicate stage file: '+f.source);
 sources.add(src);destinations.add(dst);
}
const suitePaths=manifest.checks.map(p=>inside(root,p));
if(new Set(suitePaths).size!==suitePaths.length||suitePaths.some(p=>!existsSync(p)))throw Error('Missing or duplicate suite');
for(const f of manifest.nativeFiles.filter(f=>f.source.endsWith('.gd'))){
 const src=readFileSync(inside(root,f.source),'utf8');
 for(const match of src.matchAll(/preload\("res:\/\/([^"]+)"\)/g)){
  if(!destinations.has(inside(resolve(root,'godot'),match[1])))throw Error('Missing staged preload: '+match[1]);
 }
}
console.log(JSON.stringify({stage:'manifest',status:'PASS',nativeFiles:sources.size,suites:suitePaths.length,scope:'file/dependency preflight only'}));
if(process.argv.includes('--manifest-only'))process.exit(0);
let passed=0;
for(const path of suitePaths){
 const run=spawnSync(process.execPath,[path],{cwd:root,encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024});
 if(run.stdout)process.stdout.write(run.stdout);
 if(run.stderr)process.stderr.write(run.stderr);
 if(run.status===0&&!run.error)passed++;
 else console.error('FAILED '+relative(root,path)+' '+(run.error?.message??run.status));
}
console.log(JSON.stringify({stage:'portable-suite-run',passed,total:suitePaths.length,status:passed===suitePaths.length?'PASS':'FAIL',scope:'portable Node only; native and Metal gates separate'}));
process.exitCode=passed===suitePaths.length?0:1;
