import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const rows=[];
const cmd=(g,c,pid)=>{const ok=g.command(c,pid);return {ok,events:g.drainEvents()}};
function hard(g){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'},{type:'unlockPin',pin:'1234',action:'hardcore'},{type:'setFamily',on:false}])cmd(g,c);assert.equal(g.state.familyMode,false)}
function equip(g,id){let r={id,qty:1,uid:'qa-'+id,g:0,dur:20};g.state.inventory.push(r);cmd(g,{type:'loadout',op:'equip',slot:id==='hammer'?'tool1':'main',key:r.uid});assert.equal(g.state.hotbar[g.state.hotbarIndex],id);assert.equal(r.eq,1);return r}
function mob(g,bar=100){const p=g.state.player,x=p.position.x+Math.sin(p.yaw)*1.2,z=p.position.z+Math.cos(p.yaw)*1.2;const m={uid:'qa-wolf',id:'wolf',x,y:g.heightAt(x,z),z,yaw:0,mode:'telegraph',t:0,bar,barMax:100,target:null,home:{x,z}};g.state.combat={mobs:[m],rest:{},rng:123,seq:1,spawnT:0};return m}
function boss(g){const p=g.state.player;Object.assign(p.position,{x:255,y:g.heightAt(255,-193)+1,z:-193});p.yaw=Math.PI;g.tick(1/30);g.drainEvents();const b=g.state.combat.bosses.find(b=>b.id==='boss_tinnik');assert(b);return b}
function hit(g){const e=cmd(g,{type:'strike'}).events;g.state.simTime+=.71;return e}
function check(seed,name,f){try{const g=createGame({seed});hard(g);rows.push({seed,name,pass:true,detail:f(g)})}catch(e){rows.push({seed,name,pass:false,error:String(e)})}}
for(const seed of [42,43,44,2026]){
check(seed,'club interrupts ordinary windup',g=>{const r=equip(g,'hist_club'),m=mob(g);const e=hit(g);assert.equal(m.mode,'stagger');assert(e.some(x=>x.name==='interrupt'));assert.equal(m.bar,86);assert.equal(r.dur,19);return {mode:m.mode,dur:r.dur}});
check(seed,'gladius does not inherit stun',g=>{const r=equip(g,'hist_gladius'),m=mob(g);const e=hit(g);assert.equal(m.mode,'telegraph');assert(!e.some(x=>x.name==='interrupt'));assert.equal(m.bar,84);assert.equal(r.dur,19);return {mode:m.mode,dur:r.dur}});
check(seed,'club leaves boss poise specialty to hammer',g=>{const r=equip(g,'hist_club'),b=boss(g);for(let i=0;i<6;i++){const e=hit(g);assert(e.some(x=>x.name==='hit'));assert(!e.some(x=>x.name==='stagger'&&x.how==='break'))}assert.equal(b.poise?.n??0,0);assert.equal(r.dur,14);return {poise:b.poise?.n??0,dur:r.dur}});
check(seed,'hammer six accepted hits break stance',g=>{const r=equip(g,'hammer'),b=boss(g);let all=[];for(let i=0;i<6;i++)all.push(...hit(g));assert.equal(all.filter(x=>x.name==='hit').length,6);assert.equal(all.filter(x=>x.name==='stagger'&&x.how==='break').length,1);assert.equal(b.poise.n,0);assert.equal(r.dur,14);return {mode:b.mode,dur:r.dur}});
check(seed,'immune swings cannot precharge boss poise',g=>{const r=equip(g,'hammer'),b=boss(g);b.mode='phase';const bar=b.bar;for(let i=0;i<6;i++){const e=hit(g);assert(!e.some(x=>x.name==='hit'))}assert.equal(b.bar,bar);assert.equal(r.dur,20);assert.equal(b.poise?.n??0,0);b.mode='idle';const e=hit(g);assert(e.some(x=>x.name==='hit'));assert(!e.some(x=>x.name==='stagger'&&x.how==='break'));assert.equal(b.poise.n,1);assert.equal(r.dur,19);return {poise:b.poise.n,dur:r.dur}});
check(seed,'defeating hit cannot prime dead boss poise',g=>{const r=equip(g,'hammer'),b=boss(g);b.bar=1;const e=hit(g);assert(e.some(x=>x.name==='defeated'));assert.equal(b.poise?.n??0,0);assert.equal(r.dur,19);return {mode:b.mode,dur:r.dur}});
}
console.log(JSON.stringify({pass:rows.filter(r=>r.pass).length,fail:rows.filter(r=>!r.pass).length,rows},null,2));process.exitCode=rows.some(r=>!r.pass)?1:0;
