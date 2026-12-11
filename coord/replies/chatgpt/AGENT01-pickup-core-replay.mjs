import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const original = new URL('./create-game-BSKN8Lva.js', import.meta.url);
const candidate = new URL('./agent01-pickup-compiled-copy.mjs', import.meta.url);
const hash = s => createHash('sha256').update(s).digest('hex');
const src = readFileSync(original,'utf8');
if (hash(src) !== 'a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0') throw Error('wrong compiled baseline');
const edits = [ ['e.inventory.some(e=>e.id===a.item)', 'e.inventory.some(e=>e.id===a.item&&e.g===void 0&&e.dur===void 0&&e.uid===void 0)'], ['A.inventory.some(e=>e.id===`wood`)||A.inventory.length<xe()', 'A.inventory.some(e=>e.id===`wood`&&e.g===void 0&&e.dur===void 0&&e.uid===void 0)||A.inventory.length<xe()'] ];
let patched=src; for(const [old,next] of edits){if(patched.split(old).length!==2)throw Error('nonunique compiled match');patched=patched.replace(old,next)}
let reverse=patched;for(const [old,next] of [...edits].reverse()){if(reverse.split(next).length!==2)throw Error('nonunique reversal');reverse=reverse.replace(next,old)}if(reverse!==src)throw Error('reverse mismatch');
writeFileSync(candidate,patched,{flag:'wx'});
try {
 const variants={baseline:(await import(original)).t, candidate:(await import(candidate)).t};
 const fixture=(createGame,seed,kind,rows,owner)=>{const g=createGame({seed});const s=g.state;const {x,y,z}=s.player.position;s.inventory=structuredClone(rows);s.dialog=null;s.panel=null;s.drops=kind==='drop'?[{id:'test-drop',item:'wood',qty:3,x,y,z,fx:x,fy:y,fz:z,t:1,...(owner?{own:owner}:{})}]:[];s.logs=kind==='log'?[{id:'test-log',sx:x,sz:z,x,y,z,yaw:0,tilt:Math.PI/2,w:0,roll:0,vx:0,vz:0,len:3,r:.2,phase:'rest',qty:3,t:10}]:[];return g};
 const filler=n=>Array.from({length:n},(_,i)=>({id:'axe',qty:1,g:0,dur:100,uid:'f'+i}));
 const act=(g,k)=>{if(k==='drop')g.step();else g.command({type:'action'})};
 const remains=(g,k)=>k==='drop'?g.state.drops.length:g.state.logs.length;
 const plainQty=g=>g.state.inventory.filter(r=>r.id==='wood'&&r.g===undefined&&r.dur===undefined&&r.uid===undefined).reduce((a,r)=>a+r.qty,0);
 const results=[];
 for(const seed of [42,43]){
  let cap=null;for(let n=0;n<=60;n++){const g=fixture(variants.baseline,seed,'drop',filler(n));act(g,'drop');if(remains(g,'drop')===1){cap=n;break}}
  if(cap===null||cap<2)throw Error('cannot establish cap');
  for(const [variant,createGame] of Object.entries(variants))for(const kind of ['drop','log']){
   const cases=[{name:'grade0-full',row:{id:'wood',qty:2,g:0},n:cap,accept:false},{name:'grade2-full',row:{id:'wood',qty:2,g:2},n:cap,accept:false},{name:'durable-full',row:{id:'wood',qty:1,g:0,dur:100,uid:'uwood'},n:cap,accept:false},{name:'plain-full',row:{id:'wood',qty:2},n:cap,accept:true},{name:'graded-free',row:{id:'wood',qty:2,g:2},n:cap-1,accept:true},{name:'no-row-full',row:null,n:cap,accept:false}];
   if(kind==='drop')cases.push({name:'foreign-owned-free',row:null,n:cap-1,accept:false,owner:'p2'});
   for(const c of cases){const rows=[...filler(c.n-(c.row?1:0)),...(c.row?[c.row]:[])];const g=fixture(createGame,seed,kind,rows,c.owner);const before=plainQty(g);act(g,kind);const first={len:g.state.inventory.length,plain:plainQty(g),remaining:remains(g,kind)};const expected={len:c.n+(c.accept&&!(c.row&&c.row.g===undefined&&c.row.dur===undefined&&c.row.uid===undefined)?1:0),plain:before+(c.accept?3:0),remaining:c.accept?0:1};const untouched=c.row&&c.row.g!==undefined?g.state.inventory.some(r=>JSON.stringify(r)===JSON.stringify(c.row)):true;let pass=JSON.stringify(first)===JSON.stringify(expected)&&untouched;
    if(c.accept){act(g,kind);pass&&=plainQty(g)===expected.plain&&remains(g,kind)===0;}
    if(!c.accept&&!c.owner){g.state.inventory.shift();act(g,kind);act(g,kind);pass&&=plainQty(g)===before+3&&remains(g,kind)===0&&g.state.inventory.length<=cap;}
    results.push({seed,cap,variant,kind,case:c.name,pass,first,expected});
   }
  }
 }
 const totals={};for(const k of Object.keys(variants)){const a=results.filter(x=>x.variant===k);totals[k]={passed:a.filter(x=>x.pass).length,total:a.length}};
 console.log(JSON.stringify({baselineSha256:hash(src),compiledCopySha256:hash(patched),exactReverse:true,totals,results},null,2));if(totals.candidate.passed!==totals.candidate.total)process.exitCode=1;
} finally{unlinkSync(candidate)}
