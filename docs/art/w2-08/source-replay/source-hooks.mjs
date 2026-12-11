import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import ts from '/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript/lib/typescript.js';
const root=path.dirname(fileURLToPath(import.meta.url));
let loaded=0;
registerHooks({resolve(spec,ctx,next){
 let p;
 if(spec==='three')p=path.join(root,'node_modules/three/build/three.module.js');
 else if(spec.startsWith('three/'))p=path.join(root,'node_modules',spec);
 else if(spec.startsWith('@shared/'))p=path.join(root,'shared',spec.slice(8));
 else if(spec.startsWith('.')&&ctx.parentURL?.startsWith('file:'))p=path.resolve(path.dirname(fileURLToPath(ctx.parentURL)),spec);
 if(p){for(const f of [p,p+'.ts',p+'.js',path.join(p,'index.ts')])if(existsSync(f)&&!['index.ts'].includes(path.basename(f)) || existsSync(f)&&f.endsWith('index.ts')){try{if(readFileSync(f).length>=0)return {url:pathToFileURL(f).href,shortCircuit:true}}catch{}}}
 return next(spec,ctx);
},load(url,ctx,next){if(url.startsWith("file:")&&url.endsWith(".json"))return {format:"module",source:"export default "+readFileSync(fileURLToPath(url),"utf8"),shortCircuit:true};if(url.startsWith('file:')&&url.endsWith('.ts')){let file=fileURLToPath(url);const s=readFileSync(file,'utf8');const result=ts.transpileModule(s,{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});let err=result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error);if(err.length)throw Error(file+' '+err.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' ')).join(';'));loaded++;return {format:'module',source:result.outputText,shortCircuit:true}}return next(url,ctx)}});
process.on('exit',()=>console.error('transpiled source modules',loaded));
