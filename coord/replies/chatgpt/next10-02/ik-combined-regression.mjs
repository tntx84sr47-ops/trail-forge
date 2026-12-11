// Node 22 replay of combined target regressions against pinned original source.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const read=(p,sha)=>{const b=fs.readFileSync(p);if(sha&&createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==sha)throw Error('wrong blob '+p);return b.toString()};
const root=process.argv[2]||'.',here=fileURLToPath(new URL('.',import.meta.url));
const src=read(root+'/client/src/actors/grounding.ts','395a1273ab01ad72fec72ba224dccb2edf714986'),loc=read(root+'/client/src/actors/locomotion.ts','95a8fff50ad46d5d372f805d24d0f30ac4e8dc28');
const a=read(here+'ik-combined-scale-audit.mjs','76d9ad76531ff61aa3d0f12c83e24fd1ec69df3e');
const b=read(here+'ik-combined-review.patch','0d1c5a8729d238ff49a2b144135c5f2adb536d37');
const c=read(here+'ik-stop-audit.mjs','14f642b6b98f46af24d3b7e56e624e4aa66b8218');
const d=read(here+'ik-swing-cycle-audit.mjs','ce20791e88aa601ca87197880e1b4bc8dae27115');
const changes=JSON.parse(a.split("export const changes=")[1].split(";\nexport function")[0]);let candidate=src;for(const [x,y] of changes){if(candidate.split(x).length!==2)throw Error('ambiguous change');candidate=candidate.replace(x,y)}
const apply=(source,patch,reverse=false)=>{const lines=source.split("\n");let delta=0,count=0;const q=patch.split("\n");for(let i=0;i<q.length;i++){const m=/^@@ -(\d+),(\d+) \+(\d+),(\d+) @@/.exec(q[i]);if(!m)continue;let p=i+1,old=[],next=[];while(p<q.length&&/^[ +\-]/.test(q[p])){const t=q[p][0],s=q[p++].slice(1);if(t!=="+")old.push(s);if(t!=="-")next.push(s);}if(old.length!==+m[2]||next.length!==+m[4])throw Error("count");const [x,y]=reverse?[next,old]:[old,next],pos=+(reverse?m[3]:m[1])-1+delta;if(lines.slice(pos,pos+x.length).join("\n")!==x.join("\n"))throw Error("context");lines.splice(pos,x.length,...y);delta+=y.length-x.length;count++;i=p-1;}return{source:lines.join("\n"),count}};
const f=apply(src,b),rev=apply(f.source,b,true);if(f.source!==candidate||rev.source!==src)throw Error("patch mismatch");
const stopBody=c.slice(c.indexOf("export function audit"),c.indexOf("\nconst root=process.argv"));
const run=new Function("changes",stopBody.replace("export function","function")+";return audit;")(changes);
const swingBody=d.slice(d.indexOf("export function runAudit"),d.indexOf("\nconst root=process.argv"));
let modified=swingBody.replace("export function","function").replace("function(f,leg,phase,speed,anim){","function(f,leg,phase,speed,anim,dt){").replace("3,'walk');","3,'walk',1/60);").replace("target:vector()","target:vector(),age:Infinity,stopT:-1,stopX:0,stopZ:0,stopLift:0,lastLift:0");
const start=modified.indexOf("const old=bind(src),candidate=bind("),end=modified.indexOf("\nconst make=",start);if(start<0||end<0)throw Error("missing");
modified=modified.slice(0,start)+"const old=bind(src),candidate=bind(combined);"+modified.slice(end);
const swingRun=new Function("combined",modified+";return runAudit;")(candidate);
console.log(JSON.stringify({hunks:f.count,stop:run(src,loc),swing:swingRun(src,loc)},null,2));
