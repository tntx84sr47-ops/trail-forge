import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const rows=[];
const cmd=(g,c)=>{g.command(c);return g.drainEvents()};
const tick=(g,n)=>{for(let i=0;i<n;i++){g.tick(1/30);g.drainEvents()}};
const hard=g=>{for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'},{type:'unlockPin',pin:'1234',action:'hardcore'},{type:'setFamily',on:false}])cmd(g,c);assert.equal(g.state.familyMode,false)};
const family=g=>{cmd(g,{type:'setFamily',on:true});assert.equal(g.state.familyMode,true)};
const qty=(g,id)=>g.state.inventory.filter(r=>r.id===id).reduce((n,r)=>n+r.qty,0);
function equip(g,id,dur=5){let r={id,qty:1,uid:'qa-'+id,g:0,dur,eq:1};g.state.inventory.push(r);cmd(g,{type:'setHotbarItem',slot:0,itemId:id});assert.equal(g.state.hotbar[0],id);return r}
function ammo(g,id,n){g.state.inventory=g.state.inventory.filter(r=>r.id!==id);if(n)g.state.inventory.push({id,qty:n})}
function aim(g,n=0){cmd(g,{type:'aim',on:true});if(n)tick(g,n)}
function shot(g){let es=cmd(g,{type:'fire'});return {es,throws:es.filter(e=>e.name==='throw').length}}
function mob(g,d=1.2){const p=g.state.player;let x=p.position.x+Math.sin(p.yaw)*d,z=p.position.z+Math.cos(p.yaw)*d;let m={uid:'qa-wolf',id:'wolf',x,y:g.heightAt(x,z),z,yaw:0,mode:'idle',t:0,bar:100,barMax:100,target:null,home:{x,z}};g.state.combat={mobs:[m],rest:{},rng:123,seq:1,spawnT:0};return m}
function check(seed,name,fn){try{rows.push({seed,name,status:'PASS',detail:fn(createGame({seed}))})}catch(e){rows.push({seed,name,status:'FAIL',error:String(e)})}}
for(const seed of [42,43,44,2026]){
check(seed,'bow short draw, actual release, ammo and wear',g=>{hard(g);const r=equip(g,'bow');ammo(g,'arrow',2);aim(g);let s=shot(g);assert.equal(s.throws,0);assert.equal(qty(g,'arrow'),2);assert.equal(r.dur,5);tick(g,60);s=shot(g);assert.equal(s.throws,1);assert.equal(qty(g,'arrow'),1);assert.equal(r.dur,4);assert(g.state.projectiles.some(p=>p.tool==='bow'));aim(g);assert.equal(shot(g).throws,0);assert.equal(r.dur,4);return {ammo:qty(g,'arrow'),dur:r.dur}});
check(seed,'empty bow quiver spends no wear',g=>{hard(g);let r=equip(g,'bow');ammo(g,'arrow',0);aim(g,60);let s=shot(g);assert.equal(s.throws,0);assert(s.es.some(e=>e.key==='toast.no_arrows'));assert.equal(r.dur,5);return {dur:r.dur}});
check(seed,'crossbow bolt and reload, no repeated spend',g=>{hard(g);let r=equip(g,'crossbow');ammo(g,'crossbow_bolt',2);aim(g);assert.equal(shot(g).throws,1);assert.equal(qty(g,'crossbow_bolt'),1);assert.equal(r.dur,4);assert.equal(shot(g).throws,0);assert.equal(r.dur,4);assert.equal(qty(g,'crossbow_bolt'),1);tick(g,90);aim(g);assert.equal(shot(g).throws,1);assert.equal(qty(g,'crossbow_bolt'),0);assert.equal(r.dur,3);return {dur:r.dur}});
check(seed,'Family crossbow cannot equip',g=>{family(g);g.state.inventory.push({id:'crossbow',qty:1,uid:'qa-crossbow',g:0,dur:5,eq:1});ammo(g,'crossbow_bolt',2);let before=g.state.hotbar[0];let e=cmd(g,{type:'setHotbarItem',slot:0,itemId:'crossbow'});assert.equal(g.state.hotbar[0],before);assert(e.some(e=>e.key==='toast.family_safe'));assert.equal(qty(g,'crossbow_bolt'),2);return {kept:before}});
check(seed,'Hardcore broken bow refuses shot without ammo spend',g=>{hard(g);let r=equip(g,'bow',0);ammo(g,'arrow',2);aim(g,60);let s=shot(g);assert.equal(s.throws,0);assert(s.es.some(e=>e.key==='toast.tool_broken'));assert.equal(qty(g,'arrow'),2);assert.equal(r.dur,0);return {dur:r.dur}});
check(seed,'Family sling free stones and broken tool fallback',g=>{family(g);let r=equip(g,'sling',0);ammo(g,'stone',0);aim(g,60);let s=shot(g);assert.equal(s.throws,1);assert.equal(qty(g,'stone'),0);assert.equal(r.dur,0);return {dur:r.dur,ammo:0}});
check(seed,'Hardcore sling without stones does not wear',g=>{hard(g);let r=equip(g,'sling');ammo(g,'stone',0);aim(g,60);let s=shot(g);assert.equal(s.throws,0);assert(s.es.some(e=>e.key==='toast.no_stones'));assert.equal(r.dur,5);return {dur:r.dur}});
check(seed,'Family refused melee must not wear starter axe',g=>{family(g);let m=mob(g);let before=g.state.toolDurability.axe;let es=cmd(g,{type:'strike'});assert(es.some(e=>e.key==='toast.family_safe'));assert.equal(m.bar,100);assert.equal(g.state.toolDurability.axe,before,`refused strike wear ${before}->${g.state.toolDurability.axe}`);return {before}});
check(seed,'Hardcore cooldown refusal must not wear starter axe',g=>{hard(g);let m=mob(g);cmd(g,{type:'strike'});let before=g.state.toolDurability.axe;let bar=m.bar;cmd(g,{type:'strike'});assert.equal(m.bar,bar);assert.equal(g.state.toolDurability.axe,before,`cooldown strike wear ${before}->${g.state.toolDurability.axe}`);return {before,bar}});
check(seed,'Hardcore empty swing must not wear starter axe',g=>{hard(g);let m=mob(g,-5);let before=g.state.toolDurability.axe;let es=cmd(g,{type:'strike'});assert(es.some(e=>e.name==='swing'));assert.equal(m.bar,100);assert.equal(g.state.toolDurability.axe,before,`miss wear ${before}->${g.state.toolDurability.axe}`);return {before}});
}
console.log(JSON.stringify({artifact:16469221173,build:'5e33e153c14c3f1d7ebac395516ee84c47327bf1',pass:rows.filter(r=>r.status==='PASS').length,fail:rows.filter(r=>r.status==='FAIL').length,rows},null,2));process.exitCode=rows.some(r=>r.status==='FAIL')?1:0;
