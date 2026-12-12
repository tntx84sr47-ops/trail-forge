import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const original=new URL('./create-game-BSKN8Lva.js',import.meta.url), copy=new URL('./agent01-i2-restore-copy.mjs',import.meta.url);
const hash=s=>createHash('sha256').update(s).digest('hex');
const src=readFileSync(original,'utf8');
assert.equal(hash(src),'a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0');
const edits=[['e.inventory.some(e=>e.id===a.item)','e.inventory.some(e=>e.id===a.item&&e.g===void 0&&e.dur===void 0&&e.uid===void 0)'],['A.inventory.some(e=>e.id===`wood`)||A.inventory.length<xe()','A.inventory.some(e=>e.id===`wood`&&e.g===void 0&&e.dur===void 0&&e.uid===void 0)||A.inventory.length<xe()']];
let patched=src; for(const [old,next] of edits){assert.equal(patched.split(old).length,2);patched=patched.replace(old,next)}
let reversed=patched;for(const [old,next] of [...edits].reverse()){assert.equal(reversed.split(next).length,2);reversed=reversed.replace(next,old)}assert.equal(reversed,src);
writeFileSync(copy,patched,{flag:'wx'});
const results=[];
try{
 const variants={baseline:(await import(original)).t,candidate:(await import(copy)).t};
 const filler=n=>Array.from({length:n},(_,i)=>({id:'axe',qty:1,g:0,dur:100,uid:'fixture-'+i}));
 const inv=(g,id)=>g.playerView(id).inventory;
 const plain=g=>g.filter(r=>r.id==='wood'&&r.g===undefined&&r.dur===undefined&&r.uid===undefined).reduce((n,r)=>n+r.qty,0);
 const relevant=g=>({inventory:structuredClone(g.state.inventory),guest:structuredClone(g.state.slices.p2?.inventory??null),drops:structuredClone(g.state.drops??[]),logs:structuredClone(g.state.logs??[]),coins:g.state.coins,guestCoins:g.state.slices.p2?.coins??null,online:g.state.players.p2?.online??null});
 const restore=(create,opts,g)=>{let before=relevant(g);const next=create(opts);assert.equal(next.deserialize(g.serialize()),true);assert.deepEqual(relevant(next),before);return next};
 function fixture(create,opts,id,kind,rows,own){const g=create(opts);if(id==='p2'){g.state.inventory=[{id:'wood',qty:24},{id:'hammer',qty:1,g:0,dur:100,uid:'host-hammer'}];assert.equal(g.addPlayer('p2',{profile:'adult',char:'hero'}),true);g.state.slices.p2.player.position.x+=20;g.state.slices.p2.player.position.y=g.heightAt(g.state.slices.p2.player.position.x,g.state.slices.p2.player.position.z)+1;g.state.slices.p2.inventory=structuredClone(rows);g.state.slices.p2.dialog=null;g.state.slices.p2.panel=null;}else g.state.inventory=structuredClone(rows);g.state.dialog=null;g.state.panel=null;const {x,y,z}=g.playerView(id).player.position;g.state.drops=kind==='drop'?[{id:'fixture-drop',item:'wood',qty:3,x,y,z,fx:x,fy:y,fz:z,t:1,...(own?{own}: {})}]:[];g.state.logs=kind==='log'?[{id:'fixture-log',sx:x,sz:z,x,y,z,yaw:0,tilt:Math.PI/2,w:0,roll:0,vx:0,vz:0,len:3,r:.2,phase:'rest',qty:3,t:10}]:[];return g}
 const act=(g,id,kind)=>kind==='drop'?g.step():g.command({type:'action'},id);
 const rem=(g,kind)=>kind==='drop'?g.state.drops?.length??0:g.state.logs?.length??0;
 for(const seed of [42,43])for(const worldV of [2]){const opts={seed,worldV};for(const [variant,create] of Object.entries(variants)){
  const run=(name,fn)=>{try{fn();results.push({seed,worldV,variant,name,pass:true})}catch(e){results.push({seed,worldV,variant,name,pass:false,error:e.message})}};
  for(const id of ['p1','p2'])for(const kind of ['drop','log']){
   const cap=16;
   run(id+' '+kind+' graded full restore then free/rejoin',()=>{const grade={id:'wood',qty:2,g:2};let g=fixture(variants.baseline,opts,id,kind,[...filler(cap-1),grade]);g=restore(create,opts,g);const other=id==='p2'?structuredClone(inv(g,'p1')):null;act(g,id,kind);assert.equal(inv(g,id).length,cap,'full bag row count');assert.equal(plain(inv(g,id)),0);assert.equal(rem(g,kind),1);g=restore(create,opts,g);inv(g,id).shift();if(id==='p2'){assert.equal(g.setOnline('p2',false),true);g=restore(create,opts,g);assert.equal(g.setOnline('p2',true),true);}act(g,id,kind);assert.equal(plain(inv(g,id)),3);assert.equal(rem(g,kind),0);g=restore(create,opts,g);act(g,id,kind);assert.equal(plain(inv(g,id)),3);assert.equal(rem(g,kind),0);assert.ok(inv(g,id).some(r=>JSON.stringify(r)===JSON.stringify(grade)));if(other)assert.deepEqual(inv(g,'p1'),other)});
   run(id+' '+kind+' plain full restore exactly once',()=>{let g=fixture(variants.baseline,opts,id,kind,[...filler(cap-1),{id:'wood',qty:2}]);g=restore(create,opts,g);act(g,id,kind);assert.equal(inv(g,id).length,cap);assert.equal(plain(inv(g,id)),5);assert.equal(rem(g,kind),0);g=restore(create,opts,g);act(g,id,kind);assert.equal(plain(inv(g,id)),5);assert.equal(rem(g,kind),0)});
  }
  run('guest offline owned unique trophy restore/rejoin',()=>{let g=fixture(variants.baseline,opts,'p2','drop',[],'p2');let row={id:'axe',qty:1,g:2,dur:37,uid:'unique-fixture',by:'p2'};Object.assign(g.state.drops[0],{item:'axe',qty:1,row});const host=structuredClone(inv(g,'p1'));assert.equal(g.setOnline('p2',false),true);g=restore(create,opts,g);g.step();assert.equal(rem(g,'drop'),1);assert.equal(inv(g,'p2').length,0);assert.equal(g.setOnline('p2',true),true);g.step();assert.deepEqual(inv(g,'p2'),[row]);assert.equal(rem(g,'drop'),0);g=restore(create,opts,g);g.step();assert.deepEqual(inv(g,'p2'),[row]);assert.deepEqual(inv(g,'p1'),host)});
  run('reject other world snapshot without mutation',()=>{const g=fixture(create,opts,'p1','drop',[{id:'wood',qty:2}]);const other=create({...opts,worldV:worldV===1?2:1});const before=relevant(other);assert.equal(other.deserialize(g.serialize()),false);assert.deepEqual(relevant(other),before)});
 }}
 const totals={};for(const variant of Object.keys(variants)){const a=results.filter(r=>r.variant===variant);totals[variant]={passed:a.filter(r=>r.pass).length,total:a.length}}
 console.log(JSON.stringify({original:hash(src),copy:hash(patched),exactReverse:true,totals,results},null,2));if(totals.candidate.passed!==totals.candidate.total)process.exitCode=1;
}finally{unlinkSync(copy)}
