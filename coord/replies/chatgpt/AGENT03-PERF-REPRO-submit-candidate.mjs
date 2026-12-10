// Review-only capacity proposal; run from repository root with Node.
import { readFileSync } from 'node:fs';
const before="export function benchText(c: BenchSubmitCtx): string {\n  const head = `WD BENCH · build ${c.sha} · ${c.screen}\\n${c.url}\\n\\n${c.rows.join('\\n')}\\n\\n${c.matchedHeader}\\n${c.matched.join('\\n')}\\n\\n`;\n  const room = Math.max(0, QA_LIMITS.textMax - head.length - 20);\n  return head + (c.json.length <= room ? c.json : `${c.json.slice(0, room)} …[cut]`);\n}";
const after="export function benchText(c: BenchSubmitCtx): string {\n  const head = `WD BENCH · build ${c.sha} · ${c.screen}\\n${c.url}\\n\\n${c.rows.join('\\n')}\\n\\n${c.matchedHeader}\\n${c.matched.join('\\n')}\\n\\n`;\n  const limit = QA_LIMITS.textMax;\n  if (head.length + c.json.length <= limit - 20) return head + c.json;\n  // A partial receipt must not look like machine-readable raw benchmark JSON.\n  let report: Record<string, unknown> | null = null;\n  try {\n    const parsed = JSON.parse(c.json);\n    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) report = parsed;\n  } catch { /* Unknown validity is not a pass. */ }\n  const done = report?.done === true ? 'true' : report?.done === false ? 'false' : 'unknown';\n  const invalid = !report ? 'unknown' : report.invalid == null || report.invalid === '' || report.invalid === false ? 'not reported' : 'present';\n  const reason = typeof report?.invalid === 'string' ? JSON.stringify(report.invalid.slice(0, 240)) : '';\n  const mode = c.url.slice(0, 300);\n  let text = `WD BENCH · build ${c.sha.slice(0, 40)} · ${c.screen.slice(0, 24)}\\n[cut] PARTIAL — raw JSON omitted; Copy report / Share for full receipt. Do not evaluate or trend this summary.\\ndone=${done}; invalid=${invalid}${reason ? '; reason=' + reason : ''}\\n${mode}\\n\\n`;\n  for (const line of [...c.rows, '', c.matchedHeader, ...c.matched]) {\n    if (text.length + line.length + 1 > limit) break;\n    text += line + '\\n';\n  }\n  return text;\n}";
export function propose(source) {
  if (source.split(before).length !== 2) throw Error('benchText preimage changed');
  return source.replace(before, after);
}
function loadQa(source) {
  const from=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
  const code=from('export const QA_VERSION','/** Code alphabet')+from('export function qaHash','export type QaPos')+from('function clean','export type QaChecked')+from('export function checkQaSubmit','/** Same contract as the hub');
  const js=code.replace(/^export /gm,'').replace(/: Readonly<Record<string, readonly string\[\]>>/g,'').replace(/: Record<string, unknown> \| undefined/g,'').replace(/ as Record<string, unknown>(?: \| undefined)?/g,'').replace(/\(c\): c is string =>/g,'(c) =>').replace(/: string \| null/g,'').replace(/: number \| null/g,'').replace(/: (?:string|number|unknown|QaChecked)\b/g,'');
  return new Function(js+'\nreturn {QA_VERSION,QA_LIMITS,checkQaSubmit};')();
}
function load(source,qa) {
  const js=source.slice(source.indexOf('export function benchText')).replace(/^export /gm,'')
    .replace(/\(c: BenchSubmitCtx\): string/g,'(c)')
    .replace(/let report: Record<string, unknown> \| null/g,'let report')
    .replace(/\(c: BenchSubmitCtx\): \{ ok: true; body: QaSubmit \} \| \{ ok: false; err: string \}/g,'(c)')
    .replace(/const body: QaSubmit/g,'const body');
  return new Function('QA_LIMITS','QA_VERSION','checkQaSubmit',js+'\nreturn {benchText,benchSubmit};')(qa.QA_LIMITS,qa.QA_VERSION,qa.checkQaSubmit);
}
export function replay(source,qaSource) {
  const qa=loadQa(qaSource), old=load(source,qa), next=load(propose(source),qa);
  const ctx=(json,rows=['| iPhone | high | camp |'],matched=['| iPhone | web |'])=>({device:'dev-abcdefghijkl',sha:'40b4340e',ver:'bench',lang:'ru',screen:'956x381@3.0',url:'https://example.invalid/game/?bench=1&ab=3&send=1',rows,matched,matchedHeader:'| Device | Runtime |',json});
  const json=(extra={})=>JSON.stringify({done:true,tiers:[{tier:'high',points:[{name:'camp',frames:4800}]}],...extra});
  const long=(n)=>Array.from({length:n},(_,i)=>'| '+i+' | '+'x'.repeat(150)+' |');
  const cases=[
    ['normal complete',ctx(json()),'full'],
    ['normal invalid',ctx(json({invalid:'page hidden'})),'full'],
    ['oversize invalid at end',ctx(json({rows:['x'.repeat(17000)],invalid:'page hidden'})),'partial-invalid'],
    ['oversize incomplete',ctx(json({done:false,rows:['x'.repeat(17000)]})),'partial-incomplete'],
    ['oversize missing done',ctx(JSON.stringify({tiers:[],rows:['x'.repeat(17000)]})),'partial-unknown'],
    ['long tables',ctx(json({invalid:'Battery Saver'}),long(128),long(128)),'partial-invalid'],
    ['one giant table row',ctx(json(),['x'.repeat(100000)]),'partial'],
    ['invalid JSON from old test',ctx('x'.repeat(100000)),'partial-unknown'],
    ['exact fit control',ctx(json({rows:['x'.repeat(10000)]})),'full'],
    ['privacy scrub remains',ctx(json({rows:['x'.repeat(17000)],invalid:'page hidden qa@example.invalid'})),'partial-private'],
    ['bad device refused',{...ctx(json()),device:'short'},'refused'],
  ];
  function check(api,c,expect) {
    const before=JSON.stringify(c),built=api.benchSubmit(c);
    if(expect==='refused')return {pass:!built.ok,accepted:built.ok};
    if(!built.ok)return {pass:false,accepted:false,error:built.err};
    const chk=qa.checkQaSubmit(built.body);
    if(!chk.ok)return {pass:false,accepted:false,error:chk.err};
    const t=chk.rec.text,partial=t.includes('[cut] PARTIAL'),full=t.endsWith(c.json)&&!partial;
    const pass=(expect==='full'?full:partial&&t.includes('raw JSON omitted')&&t.includes('Do not evaluate or trend')&&
      (expect!=='partial-invalid'||(t.includes('invalid=present')&&t.includes(JSON.parse(c.json).invalid)))&&
      (expect!=='partial-incomplete'||t.includes('done=false'))&&
      (expect!=='partial-unknown'||t.includes('done=unknown'))&&
      (expect!=='partial-private'||(t.includes('invalid=present')&&t.includes('[email]')&&!t.includes('qa@example.invalid'))))&&
      built.body.text.length<=qa.QA_LIMITS.textMax&&before===JSON.stringify(c);
    return {pass,accepted:true,chars:built.body.text.length,storedChars:t.length,partial,full};
  }
  return cases.map(([name,c,expect])=>({name,baseline:check(old,c,expect),candidate:check(next,c,expect)}));
}
const results=replay(readFileSync('shared/bench-submit.ts','utf8'),readFileSync('shared/qa-inbox.ts','utf8'));
console.log(JSON.stringify(results,null,2));
if(results.some(x=>!x.candidate.pass))process.exitCode=1;
