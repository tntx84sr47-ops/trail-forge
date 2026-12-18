// Independent lifecycle regression, not a replacement benchmark or a browser test.
// node coord/replies/chatgpt/AGENT03-PERF-REPRO-lifecycle.mjs [path/to/bench.ts]
// Executes exact callback/completion snippets with TS annotations removed and fake DOM/timers.
import { readFileSync } from 'node:fs';
function between(s, a, b) {
  const start = s.indexOf(a);
  const end = s.indexOf(b, start + a.length);
  if (start < 0 || end < 0) throw new Error('Source changed: review fixture anchors');
  return s.slice(start, end);
}
export function replay(source) {
  const init = between(source, '    keepScreenAwake((st) => {', '    setTier(this.plan[0]!.tier);')
    .replace('(why: string): void =>', '(why) =>')
    .replace('(window as unknown as { __tf?: { state?: { batterySaver?: boolean } } }).__tf', 'window.__tf');
  const finish = between(source, "        this.phase = 'done';", '        return;')
    .replace('(window as unknown as { __tfDynLite?: { t: number; on: boolean; ms: number }[] }).__tfDynLite', 'window.__tfDynLite');
  function boot() {
    const listeners = [], timers = [], log = [], callbacks = [];
    const wake = {textContent:'',style:{}};
    const document = {hidden:false, addEventListener:(name,cb)=>listeners.push(cb)};
    const window = {__tf:{state:{batterySaver:false}},__tfDynLite:[],setInterval:cb=>timers.push(cb)};
    const bench = {report:{done:false,tiers:[]},active:true,phase:'record',summarize(){},show(){}};
    new Function('keepScreenAwake','wake','document','window',init)
      .call(bench, cb=>callbacks.push(cb),wake,document,window);
    return {bench,window,hide(){document.hidden=true;listeners.forEach(cb=>cb());},
      saver(){window.__tf.state.batterySaver=true;timers.forEach(cb=>cb());},
      awake(){callbacks.forEach(cb=>cb('on'));},
      finish(){new Function('window','console',finish).call(bench,window,{log:s=>log.push(s)});},
      receipt(){return JSON.stringify(bench.report);}, log};
  }
  const cases = [
    ['in-run visibility is invalid', h=>{h.hide();return !!h.bench.report.invalid;}],
    ['in-run saver is invalid', h=>{h.saver();return !!h.bench.report.invalid;}],
    ['completed report remains valid after visibility', h=>{h.finish();const before=h.receipt();h.hide();return h.receipt()===before;}],
    ['completed report remains valid after saver', h=>{h.finish();const before=h.receipt();h.saver();return h.receipt()===before;}],
    ['late wake-lock callback does not change report', h=>{h.finish();const before=h.receipt();h.awake();return h.receipt()===before;}],
    ['governor events snapshot does not alias live array', h=>{h.window.__tfDynLite.push({t:1,on:true,ms:2});h.finish();const before=h.receipt();h.window.__tfDynLite.push({t:2,on:false,ms:3});return h.receipt()===before;}],
    ['first invalid reason survives later events after completion',h=>{h.hide();h.finish();const before=h.receipt();h.saver();return h.receipt()===before;}],
    ['healthy completion emits exact done snapshot',h=>{h.finish();return h.bench.report.done===true && h.bench.active===false && h.log[0]==='TF_BENCH '+h.receipt();}],
  ];
  return cases.map(([name,run])=>({name,pass:run(boot())}));
}
const results = replay(readFileSync(process.argv[2] ?? 'client/src/render/bench.ts','utf8'));
console.log(JSON.stringify(results,null,2));
if (results.some(x=>!x.pass)) process.exitCode=1;
