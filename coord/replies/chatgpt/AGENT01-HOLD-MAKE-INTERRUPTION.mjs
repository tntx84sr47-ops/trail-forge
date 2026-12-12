// Agent01 review-only exact-source replay. Node CLI: node this-file.mjs /path/to/pinned/hold-make.ts
// Verify input blob via git hash-object = 9c0f2903e992305d3ca7833da07e8847434b3c55.
import { readFileSync } from 'node:fs';
function proposal(s){
 const one=(a,b)=>{if(s.split(a).length!==2)throw Error("context mismatch");s=s.replace(a,b)};
 one("    timer = null;\n  };\n  btn.addEventListener('pointerdown'",`    timer = null;
    window.removeEventListener('tf-qa-input-open', interrupt);
    window.removeEventListener('blur', interrupt);
    window.removeEventListener('pagehide', interrupt);
    document.removeEventListener('visibilitychange', visibility);
  };
  const interrupt = (): void => {
    if (timer !== null) fired = true;
    clear();
  };
  const visibility = (): void => { if (document.hidden) interrupt(); };
  btn.addEventListener('pointerdown'`);
 one("    timer = setTimeout(() => {\n      timer = null;\n      fired = true;\n      onHold();\n    }, ms);",`    if (!btn.isConnected || document.hidden || document.getElementById('qaOverlay')?.hidden === false) {
      fired = true;
      return;
    }
    window.addEventListener('tf-qa-input-open', interrupt);
    window.addEventListener('blur', interrupt);
    window.addEventListener('pagehide', interrupt);
    document.addEventListener('visibilitychange', visibility);
    timer = setTimeout(() => {
      clear();
      fired = true;
      if (!btn.isConnected || document.hidden || document.getElementById('qaOverlay')?.hidden === false) return;
      onHold();
    }, ms);`);
 return s;
}
function erase(s){return s.replace("export const ","const ").replace("export function ","function ").replace("btn: HTMLElement | null, onHold: () => void","btn, onHold").replace(": void {"," {").replace(": ReturnType<typeof setTimeout> | null","").replaceAll("(): void =>","() =>")}
function replay(source){
 const results=[];
 for(const name of ["tap","hold","pointercancel","pointerleave","detached","qa-open","qa-open-close","blur","pagehide","hidden","qa-already-open","fresh-after-qa"]){
  const evt=()=>({m:new Map(),addEventListener(n,f){if(!this.m.has(n))this.m.set(n,new Set());this.m.get(n).add(f)},removeEventListener(n,f){this.m.get(n)?.delete(f)},emit(n){let stopped=false;const e={preventDefault(){},stopImmediatePropagation(){stopped=true}};for(const f of [...(this.m.get(n)||[])]){f(e);if(stopped)break}return stopped}});
  const win=evt(),doc=Object.assign(evt(),{hidden:false,qa:{hidden:true},getElementById(n){return n==="qaOverlay"?this.qa:null}}),btn=Object.assign(evt(),{isConnected:true});let seq=0,now=0,holds=0,taps=0;const timers=new Map();const set=(f,d)=>{timers.set(++seq,{f,at:now+d});return seq},clear=id=>timers.delete(id),tick=ms=>{const end=now+ms;for(;;){const next=[...timers.entries()].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].f()}now=end};
  const wire=new Function("window","document","setTimeout","clearTimeout",erase(source)+"\nreturn wireHoldMake;")(win,doc,set,clear);wire(btn,()=>holds++);
  const click=()=>{if(!btn.emit("click"))taps++}; const open=()=>{doc.qa.hidden=false;win.emit("tf-qa-input-open")};
  if(name==="qa-already-open")open();
  btn.emit("pointerdown");tick(100);
  if(name==="tap"){btn.emit("pointerup");click()}
  if(name==="pointercancel"||name==="pointerleave")btn.emit(name);
  if(name==="detached")btn.isConnected=false;
  if(name==="qa-open"||name==="qa-open-close"||name==="fresh-after-qa"){open();if(name!=="qa-open")doc.qa.hidden=true}
  if(name==="blur"||name==="pagehide")win.emit(name);
  if(name==="hidden"){doc.hidden=true;doc.emit("visibilitychange")}
  tick(700);
  if(name==="hold"){btn.emit("pointerup");click()}
  if(name==="qa-open-close"){btn.emit("pointerup");click()}
  if(name==="fresh-after-qa"){btn.emit("pointerdown");tick(700);btn.emit("pointerup");click()}
  const expectedHold=["hold","fresh-after-qa"].includes(name)?1:0,expectedTap=name==="tap"?1:0;
  const listeners=[...win.m.values(),...doc.m.values()].reduce((n,s)=>n+s.size,0);
  results.push({name,holds,taps,listeners,timers:timers.size,pass:holds===expectedHold&&taps===expectedTap&&listeners===0&&timers.size===0});
 }
 return results;
}
const original = readFileSync(process.argv[2], 'utf8');
const candidate = proposal(original);
const baseline = replay(original), after = replay(candidate);
console.log(JSON.stringify({baseline,after, synthetic:true, fullGameExecuted:false},null,2));
if (!after.every(x=>x.pass)) process.exitCode=1;
// Candidate source may be reviewed by importing proposal; no file writes or automatic application.
export { proposal, replay };
