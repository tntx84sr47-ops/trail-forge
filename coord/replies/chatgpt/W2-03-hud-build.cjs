const fs=require('node:fs'), path=require('node:path'), cp=require('node:child_process'), ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript');
const root='/tmp/w203-ui-source', out='/tmp/w203-special-candidate';
const s=fs.readFileSync('/mnt/data/w203core/create-game-BSKN8Lva.js','utf8');const start=s.indexOf('weapons:{dart_rifle:{draw:0,reload:1.2'),end=s.indexOf(',charge:{',start);if(start<0||end<0)throw Error('ranged table missing');const table=s.slice(start+8,end);const ranged=Function('return ('+table+')')();if(Object.keys(ranged).length!==6)throw Error('bad roster');
for(const variant of ['old','new']){
 const dir=path.join(out,'hud-'+variant);fs.mkdirSync(dir,{recursive:true});
 function get(file){return variant==='old'?cp.execFileSync('git',['-C',root,'show','HEAD:shared/combat/'+file],{encoding:'utf8'}):fs.readFileSync(path.join(root,'shared/combat',file),'utf8')}
 for(const file of ['weapon-info.ts','weapon-roles.ts','ballistics.ts']){
 let code=get(file); if(file==='ballistics.ts')code=code.replace("import rangedJson from '../../data/ranged.json';",'const rangedJson = '+JSON.stringify({weapons:ranged})+';');code=code.replaceAll("'./ranged.ts'","'./ranged.mjs'").replaceAll("'./weapon-roles.ts'","'./weapon-roles.mjs'").replaceAll("'./ballistics.ts'","'./ballistics.mjs'");
 const result=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},reportDiagnostics:true});if(result.diagnostics?.length)throw Error(JSON.stringify(result.diagnostics));fs.writeFileSync(path.join(dir,file.replace('.ts','.mjs')),result.outputText);
 }
 fs.writeFileSync(path.join(dir,'ranged.mjs'),'export const RANGED = '+JSON.stringify(ranged)+';\n');
}
console.log('Source projection isolated transpile: old/new exact weapon-info and role/ballistics source, original compiled ranged table.');
