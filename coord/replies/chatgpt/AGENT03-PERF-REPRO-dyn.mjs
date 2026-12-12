// Agent 03: replay existing controller, not a new adaptive-quality mechanism.
// node coord/replies/chatgpt/AGENT03-PERF-REPRO-dyn.mjs [client/src/render/dyn-res.ts]
import { readFileSync } from 'node:fs';
export function replay(source) {
  // Erase only TS syntax used by the pinned source, fail if future syntax changes.
  const js = source.replace(/^export type DynResOpts = .*;\n/m,'')
    .replace(/^export /gm,'').replace(/\bprivate /g,'')
    .replace(/: DynResOpts\b/g,'').replace(/: number\b/g,'')
    .replace(/\): void/g,')').replace(/\) \| null \{/g,') {');
  const {DynRes} = new Function(js+'\nreturn {DynRes};')();
  function runner(cap=2) {
    const d=new DynRes(cap), events=[]; let t=0, frames=0;
    return {events, feed(ms,seconds) {
      for(let i=0;i<Math.round(seconds*1000/ms);i++) {
        t+=ms;frames++;const lite=d.lite;const next=d.frame(t,ms);
        if(next!==null||lite!==d.lite)events.push({t:Math.round(t),ratio:d.current,lite:d.lite});
      }
      return {ratio:d.current,lite:d.lite,frames};
    },cap(c){d.setCap(c);return {ratio:d.current,lite:d.lite};}};
  }
  const a=runner(), cold=a.feed(1000/60,10), hot=a.feed(25,24),
    cooled=a.feed(1000/60,120), fast=a.feed(1000/120,24);
  const b=runner();b.feed(25,6);const lower=b.cap(1.2),raised=b.cap(2),afterRaise=b.feed(1000/60,30);
  const c=runner(1),belowFloor=c.feed(25,8);
  const d=runner();d.feed(25,1.9);d.cap(1.5);const stale=d.feed(10,.2);
  const e=runner();e.feed(1000/60,10);const stalled=e.feed(300,30);
  return {cold,hot,cooled,fast,events:a.events,lower,raised,afterRaise,belowFloor,stale,staleEvents:d.events,stalled,
    // No unapproved GPU-headroom or recovery policy is asserted.
    invariantChecks:[
      {name:'60Hz cold stays at cap',pass:cold.ratio===2&&!cold.lite},
      {name:'25ms lowers to floor then lite',pass:hot.ratio===1.2&&hot.lite},
      {name:'8.33ms eventually recovers',pass:fast.ratio===2&&!fast.lite},
      {name:'cap never exceeded after lowering',pass:lower.ratio<=1.2},
      {name:'cap respected below nominal floor',pass:belowFloor.ratio<=1},
      {name:'300ms outliers excluded from controller',pass:stalled.ratio===2},
    ],
    observations:{
      cooledAt60StillLite:cooled.lite&&cooled.ratio===hot.ratio,
      raisedCapDoesNotImmediatelyRestore:raised.ratio<2,
      capChangeCanConsumePreviousWindow:stale.ratio<1.5,
      belowFloorCanEnableLite:belowFloor.lite,
    }};
}
const result=replay(readFileSync(process.argv[2]??'client/src/render/dyn-res.ts','utf8'));
console.log(JSON.stringify(result,null,2));
if(result.invariantChecks.some(x=>!x.pass))process.exitCode=1;
