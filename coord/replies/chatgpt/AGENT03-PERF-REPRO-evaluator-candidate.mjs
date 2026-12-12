// Agent03 selective evaluator proposal; not installed into production.
// node coord/replies/chatgpt/AGENT03-PERF-REPRO-evaluator-candidate.mjs
import { readFileSync } from 'node:fs';
const replacements = [
  [
    "  const rows = [];\n  for (const t of report?.tiers ?? []) {\n    for (const p of t.points ?? []) {",
    "  const rows = [];\n  const incomplete = [];\n  const tiers = Array.isArray(report?.tiers) ? report.tiers : [];\n  if (report?.done !== true) incomplete.push('report not completed');\n  if (!tiers.length) incomplete.push('no tiers');\n  for (const t of tiers) {\n    if (!t || typeof t.tier !== 'string' || !t.tier.trim() || !Array.isArray(t.points) || !t.points.length) {\n      incomplete.push('missing or empty tier');\n      continue;\n    }\n    for (const p of t.points) {\n      if (!p || typeof p.name !== 'string' || !p.name.trim()) {\n        incomplete.push('missing scene');\n        continue;\n      }\n      if (!Number.isInteger(p.frames) || p.frames <= 0 || !Number.isFinite(p.meanMs) || p.meanMs <= 0)\n        incomplete.push(t.tier + '/' + p.name + ': invalid frame sample');\n      for (const key of ['low1Fps', 'worstMs', 'fpsFirst', 'fpsLast', 'slow33']) {\n        if (p[key] !== undefined && (!Number.isFinite(p[key]) || p[key] < 0))\n          incomplete.push(t.tier + '/' + p.name + ': invalid ' + key);\n      }\n      if (p.slow33 !== undefined && (!Number.isInteger(p.slow33) || p.slow33 > p.frames))\n        incomplete.push(t.tier + '/' + p.name + ': invalid slow frame count');"
  ],
  [
    "  return { ok: rows.length > 0 && rows.every((r) => r.pass), empty: rows.length === 0, rows };",
    "  const invalid = report?.invalid != null && report.invalid !== false && report.invalid !== '';\n  const status = invalid ? 'INVALID' : incomplete.length || !rows.length ? 'INCOMPLETE' : rows.every(r => r.pass) ? 'PASS' : 'FAIL';\n  return { ok: status === 'PASS', empty: rows.length === 0, rows, status, incomplete, invalid: invalid ? report.invalid : null };"
  ],
  [
    "(r.pass ? 'PASS' : 'FAIL').padStart(8)",
    "(v.status === 'INVALID' || v.status === 'INCOMPLETE' ? v.status : r.pass ? 'PASS' : 'FAIL').padStart(8)"
  ],
  [
    "  out.push(v.empty ? 'NO DATA: the run produced no points' : v.ok ? 'ALL SCENES PASS' : 'SOME SCENES FAIL');",
    "  if (v.status === 'INVALID') out.push('INVALID: ' + String(v.invalid));\n  else if (v.status === 'INCOMPLETE') out.push('INCOMPLETE: ' + (v.empty ? 'NO DATA: ' : '') + v.incomplete.join('; '));\n  else out.push(v.empty ? 'NO DATA: the run produced no points' : v.ok ? 'ALL SCENES PASS' : 'SOME SCENES FAIL');"
  ]
];
export function propose(source) {
  let out=source;
  for(const [before,after] of replacements) {
    if(out.split(before).length!==2) throw Error('Exact preimage changed; re-review before applying');
    out=out.replace(before,after);
  }
  return out;
}
export function replay(source) {
  const load=s=>new Function(s.replace(/^export /gm,'')+'\nreturn {evaluate,formatVerdict,trend,TARGETS};')();
  const baseline=load(source), candidate=load(propose(source));
  const pt=(o={})=>({name:'camp',frames:1000,meanMs:16.5,low1Fps:45,slow33:5,fpsFirst:58,fpsLast:56,worstMs:30,...o});
  const rep=(p=[pt()])=>({done:true,tiers:[{tier:'high',points:p}]});
  const cases=[
    ['healthy',rep(),'PASS'],
    ['slow',rep([pt({meanMs:25})]),'FAIL'],
    ['low1',rep([pt({low1Fps:30})]),'FAIL'],
    ['slow fraction',rep([pt({slow33:60})]),'FAIL'],
    ['thermal tail',rep([pt({fpsLast:30})]),'FAIL'],
    ['saver',{...rep(),invalid:'Battery Saver'},'INVALID'],
    ['hidden',{...rep(),invalid:'page hidden'},'INVALID'],
    ['done false',{...rep(),done:false},'INCOMPLETE'],
    ['done missing',{tiers:rep().tiers},'INCOMPLETE'],
    ['invalid incomplete',{...rep(),done:false,invalid:'hidden'},'INVALID'],
    ['invalid empty',{done:true,invalid:'hidden',tiers:[]},'INVALID'],
    ['empty',{done:true,tiers:[]},'INCOMPLETE'],
    ['zero frames',rep([pt({frames:0})]),'INCOMPLETE'],
    ['empty second tier',{...rep(),tiers:[...rep().tiers,{tier:'ultra',points:[]}]},'INCOMPLETE'],
    ['non-finite mean',rep([pt({meanMs:Infinity})]),'INCOMPLETE'],
    ['non-finite low',rep([pt({low1Fps:NaN})]),'INCOMPLETE'],
    ['slow count > frames',rep([pt({slow33:1001})]),'INCOMPLETE'],
    ['negative slow count',rep([pt({slow33:-1})]),'INCOMPLETE'],
    ['malformed tier',{done:true,tiers:[null]},'INCOMPLETE'],
    ['malformed point',rep([null]),'INCOMPLETE'],
    ['malformed tiers container',{done:true,tiers:{}},'INCOMPLETE'],
    ['legacy optional fields',rep([{name:'camp',frames:500,meanMs:15}]),'PASS'],
    ['empty undefined report',undefined,'INCOMPLETE'],
    ['invalid slow report',{...rep([pt({meanMs:30})]),invalid:'hidden'},'INVALID'],
  ];
  const check=(api,input,expected,strict)=>{
    try {
      const before=JSON.stringify(input),v=api.evaluate(input),s=api.formatVerdict(v);
      const actual=v.status??(v.ok?'PASS':v.empty?'INCOMPLETE':'FAIL');
      return {actual,ok:v.ok,pass:actual===expected&&v.ok===(expected==='PASS')&&before===JSON.stringify(input)&&(!strict||!['INVALID','INCOMPLETE'].includes(expected)||(!s.includes('ALL SCENES PASS')&&s.includes(expected)))};
    } catch(e) {return {actual:'THREW',error:String(e),pass:false};}
  };
  const results=cases.map(([name,input,expected])=>({name,expected,baseline:check(baseline,input,expected,false),candidate:check(candidate,input,expected,true)}));
  const hitch=candidate.evaluate(rep([pt({worstMs:3933.3})]));
  return {results,baselinePass:results.filter(r=>r.baseline.pass).length,candidatePass:results.filter(r=>r.candidate.pass).length,diagnosticHitchStatus:hitch.status,thresholdsUnchanged:JSON.stringify(candidate.TARGETS)===JSON.stringify(baseline.TARGETS)};
}
const result=replay(readFileSync(process.argv[2]??'scripts/bench-eval.mjs','utf8'));
console.log(JSON.stringify(result,null,2));
if(result.candidatePass!==result.results.length||!result.thresholdsUnchanged)process.exitCode=1;
