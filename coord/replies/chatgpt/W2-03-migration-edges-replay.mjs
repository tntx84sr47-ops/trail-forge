import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const rows=[];
const cmd=(g,c,pid)=>{const ok=g.command(c,pid);return {ok,events:g.drainEvents()}};
function hard(g){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'},{type:'unlockPin',pin:'1234',action:'hardcore'},{type:'setFamily',on:false}])cmd(g,c);assert.equal(g.state.familyMode,false)}
function ammo(inv,id='arrow'){for(let i=inv.length-1;i>=0;i--)if(inv[i].id===id)inv.splice(i,1);inv.push({id,qty:4})}
const qty=(inv,id)=>inv.filter(r=>r.id===id).reduce((a,r)=>a+r.qty,0);
const eq=inv=>inv.filter(r=>r.id==='bow'&&r.eq===1);
const bows=inv=>inv.filter(r=>r.id==='bow');
const select=(g,id='bow',pid)=>cmd(g,{type:'setHotbarItem',slot:0,itemId:id},pid);
const tick=(g,n=60)=>{for(let i=0;i<n;i++){g.tick(1/30);g.drainEvents()}};
const fire=(g,pid)=>{cmd(g,{type:'aim',on:true},pid);tick(g);return cmd(g,{type:'fire'},pid).events.some(e=>e.name==='throw')};
function check(seed,name,fn){try{const g=createGame({seed});hard(g);rows.push({seed,name,pass:true,detail:fn(g,seed)})}catch(e){rows.push({seed,name,pass:false,error:String(e)})}}
for(const seed of [42,43,44,2026]){
check(seed,'legacy plain stack converts exactly once; selected UID pays wear',g=>{let inv=g.state.inventory;inv.push({id:'bow',qty:3});ammo(inv);select(g);assert(fire(g));assert.equal(qty(inv,'bow'),3);assert.equal(eq(inv).length,1);assert.equal(eq(inv)[0].dur,99);assert.equal(new Set(bows(inv).map(r=>r.uid)).size,3);assert.equal(qty(inv,'arrow'),3);return {qty:3,uid:eq(inv)[0].uid,dur:eq(inv)[0].dur}});
check(seed,'preexisting equipped UID survives conversion of new plain row',g=>{const inv=g.state.inventory;inv.push({id:'bow',qty:1,uid:'qa-chosen',g:0,dur:7,eq:1},{id:'bow',qty:2});ammo(inv);select(g);assert(fire(g));assert.equal(eq(inv).length,1);assert.equal(eq(inv)[0].uid,'qa-chosen');assert.equal(eq(inv)[0].dur,6);assert.equal(qty(inv,'bow'),3);return {uid:'qa-chosen',dur:6}});
check(seed,'old broken condition survives migration and cannot shoot',g=>{const inv=g.state.inventory;inv.push({id:'bow',qty:1,g:0,dur:0});ammo(inv);select(g);assert(!fire(g));assert.equal(eq(inv).length,1);assert.equal(eq(inv)[0].dur,0);assert.equal(qty(inv,'arrow'),4);return {dur:0,ammo:4}});
check(seed,'selected legacy row survives actual serialize/deserialize then fires', (g,seed)=>{g.state.inventory.push({id:'bow',qty:1});ammo(g.state.inventory);select(g);const h=createGame({seed});assert(h.deserialize(g.serialize()));const inv=h.state.inventory;assert(fire(h));assert.equal(eq(inv).length,1);assert.equal(eq(inv)[0].dur,99);return {uid:eq(inv)[0].uid,dur:99}});
check(seed,'instance cap does not permit free shot from overflow plain stack',g=>{const inv=g.state.inventory;for(let i=0;i<24;i++)inv.push({id:'bow',qty:1,uid:'qa-'+i,g:0,dur:5});inv.push({id:'bow',qty:2});ammo(inv);select(g);assert(!fire(g));assert.equal(qty(inv,'arrow'),4);assert.equal(qty(inv,'bow'),26);assert.equal(eq(inv).length,0);cmd(g,{type:'loadout',op:'equip',slot:'ranged',key:'qa-0'});assert(fire(g));assert.equal(eq(inv)[0].uid,'qa-0');assert.equal(eq(inv)[0].dur,4);return {qty:26,ammo:3,uid:'qa-0'}});
check(seed,'guest migration selects own bow; host inventory untouched',g=>{assert(g.addPlayer('qa-guest',{profile:'adult',char:'hero'}));const guest=g.state.slices['qa-guest'];guest.inventory.push({id:'bow',qty:1});ammo(guest.inventory);select(g,'bow','qa-guest');assert(fire(g,'qa-guest'));assert.equal(eq(guest.inventory).length,1);assert.equal(eq(guest.inventory)[0].dur,99);assert.equal(qty(guest.inventory,'arrow'),3);assert.equal(qty(g.state.inventory,'bow'),0);return {guestUid:eq(guest.inventory)[0].uid,dur:99}});
}
console.log(JSON.stringify({pass:rows.filter(r=>r.pass).length,fail:rows.filter(r=>!r.pass).length,rows},null,2));process.exitCode=rows.some(r=>!r.pass)?1:0;
