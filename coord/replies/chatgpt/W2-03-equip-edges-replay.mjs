import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const cmd=(g,c,pid)=>{let ok=g.command(c,pid);return {ok,events:g.drainEvents()}};
function hard(g){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'},{type:'unlockPin',pin:'1234',action:'hardcore'},{type:'setFamily',on:false}])cmd(g,c);assert.equal(g.state.familyMode,false)}
const qty=(g,id)=>g.state.inventory.filter(r=>r.id===id).reduce((a,r)=>a+r.qty,0);
const fire=g=>{cmd(g,{type:'aim',on:true});for(let i=0;i<60;i++){g.tick(1/30);g.drainEvents()};return cmd(g,{type:'fire'}).events.some(e=>e.name==='throw')};
const rows=[];
for(const seed of [42,43,44,2026])for(const variant of ['stale','restore','unequipped','brokenUnequipped','legacyPlain','starter']){
 let g=createGame({seed});hard(g);const tool=variant==='starter'?'dart_rifle':'bow';let row;
 if(variant==='legacyPlain')g.state.inventory.push({id:'bow',qty:1});
 else if(variant!=='starter'){row={id:'bow',qty:1,uid:'qa-bow',g:0,dur:variant==='brokenUnequipped'?0:5,...(['stale','restore'].includes(variant)?{eq:1}:{})};g.state.inventory.push(row)}
 g.state.inventory=g.state.inventory.filter(r=>r.id!=='arrow');g.state.inventory.push({id:'arrow',qty:2});if(variant==='unequipped')cmd(g,{type:'loadout',op:'equip',slot:'ranged',key:'qa-bow'});else cmd(g,{type:'setHotbarItem',slot:0,itemId:tool});
 if(['stale','restore'].includes(variant)){g.state.inventory=g.state.inventory.filter(r=>r.id!=='bow');if(variant==='restore'){const h=createGame({seed});assert(h.deserialize(g.serialize()));g=h;}}
 let shot=fire(g),after=qty(g,'arrow');let expected=['legacyPlain','starter','unequipped'].includes(variant);let pass=shot===expected&&(variant==='starter'||after===(expected?1:2))&&(variant!=='unequipped'||row.dur===4);
 rows.push({seed,variant,selected:g.state.hotbar[g.state.hotbarIndex],shot,after,dur:row?.dur,eq:row?.eq,pass});
}
console.log(JSON.stringify({pass:rows.filter(r=>r.pass).length,fail:rows.filter(r=>!r.pass).length,rows},null,2));process.exitCode=rows.some(r=>!r.pass)?1:0;
