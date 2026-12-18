// Review-only candidate: add a receipt status to existing qa-pull Markdown.
import { readFileSync } from 'node:fs';
const anchor="export function reportMarkdown(r: QaRecord, shotFile: string | null): string {", helper="/** Receipt structure only; never a performance verdict or proof of a complete run. */\nfunction benchReceiptStatus(text: string): string {\n  const t = text.trimEnd();\n  if (t.split('\\n')[1]?.startsWith('[cut] PARTIAL') || t.endsWith(' …[cut]'))\n    return 'PARTIAL — full Copy/Share JSON required; do not evaluate or trend';\n  if (!t.startsWith('WD BENCH · build '))\n    return 'UNVERIFIED — unknown benchmark receipt format; do not evaluate or trend';\n  const start = t.lastIndexOf('\\n\\n{');\n  if (start < 0) return 'UNVERIFIED — raw JSON missing; do not evaluate or trend';\n  try {\n    const raw = JSON.parse(t.slice(start + 2));\n    if (!raw || typeof raw !== 'object' || Array.isArray(raw))\n      return 'UNVERIFIED — raw JSON malformed; do not evaluate or trend';\n    if (raw.invalid != null && raw.invalid !== false && raw.invalid !== '')\n      return 'INVALID — do not evaluate or trend';\n    if (raw.done !== true || !Array.isArray(raw.tiers) || !raw.tiers.length ||\n        raw.tiers.some(tier => !tier || !Array.isArray(tier.points) || !tier.points.length))\n      return 'INCOMPLETE — do not evaluate or trend';\n    return 'RAW JSON PRESENT — check validity, plan and matched conditions in evaluator; not a PASS';\n  } catch {\n    return 'UNVERIFIED — raw JSON malformed or truncated; do not evaluate or trend';\n  }\n}\n\n", line="    '## Report text',", extra="    r.ver === 'bench' ? `**Benchmark receipt: ${benchReceiptStatus(r.text)}**` : null,\n    r.ver === 'bench' ? '' : null,\n";
export function propose(source) {
  if (source.split(anchor).length!==2 || source.split(line).length!==2) throw Error('Preimage changed');
  return source.replace(anchor,helper+anchor).replace(line,extra+line);
}
function load(source) {
  const start=source.indexOf('const when ='), end=source.indexOf('async function pull(');
  if(start<0||end<start)throw Error('Source anchor changed');
  const js=source.slice(start,end).replace(/^export /gm,'').replace(/\(t: number\)/g,'(t)').replace(/\(text: string\): string/g,'(text)').replace(/\(r: QaRecord, shotFile: string \| null\): string/g,'(r, shotFile)').replace(/const lines: \(string \| null\)\[\]/g,'const lines');
  // Only reportMarkdown is exercised; TFREPORT decoder mocked as null, synthetic records carry tf=''.
  return new Function('decodeTfReport','GAME',js+'\nreturn reportMarkdown;')(()=>null,'https://example.invalid/game/');
}
export function replay(source) {
  const old=load(source), next=load(propose(source)), prefix='WD BENCH · build abc · 956x381@3.0\nhttps://example.invalid/game/?bench=1\n\n| row |\n\n';
  const complete=JSON.stringify({done:true,build:'abc',tiers:[{tier:'high',points:[{name:'camp',frames:120}]}]});
  const withRaw=(obj)=>prefix+JSON.stringify(obj);
  const valid=JSON.parse(complete);
  const cases=[
    ['normal raw',prefix+complete,'RAW JSON PRESENT'],
    ['invalid raw',withRaw({...valid,invalid:'Battery Saver'}),'INVALID'],
    ['done false',withRaw({...valid,done:false}),'INCOMPLETE'],
    ['done missing',withRaw({tiers:valid.tiers}),'INCOMPLETE'],
    ['empty tier',withRaw({...valid,tiers:[{tier:'high',points:[]}]}),'INCOMPLETE'],
    ['new partial','WD BENCH · build abc · screen\n[cut] PARTIAL — raw JSON omitted\ndone=true; invalid=present\n| table |','PARTIAL'],
    ['old cut',prefix+'{"done":true,"tiers": …[cut]','PARTIAL'],
    ['truncated without marker',prefix+'{"done":true,"tiers":[','UNVERIFIED'],
    ['table only',prefix+'| no JSON |','UNVERIFIED'],
    ['unrecognized text','unrecognized '+complete,'UNVERIFIED'],
    ['normal QA',prefix+complete,null],
  ];
  return cases.map(([name,text,status])=>{
    const r={id:'QA-ABCD-EFGH',at:0,sha:'abc',ver:status===null?'game':'bench',lang:'en',cats:['gfx'],lanes:['CHATGPT'],note:'synthetic',pos:null,world:null,text,tf:''};
    const before=old(r,null),after=next(r,null);
    const expected=status===null?before:before.replace('## Report text','**Benchmark receipt: '+status);
    const check=out=>status===null?out===before:out.includes('**Benchmark receipt: '+status)&&out.includes(r.text.trim())&&!out.includes('ALL SCENES PASS');
    return {name,baseline:check(before),candidate:check(after),ordinaryUnchanged:status===null?after===before:null};
  });
}
const results=replay(readFileSync('scripts/qa-pull.mts','utf8'));
console.log(JSON.stringify(results,null,2));
if(results.some(x=>!x.candidate))process.exitCode=1;
