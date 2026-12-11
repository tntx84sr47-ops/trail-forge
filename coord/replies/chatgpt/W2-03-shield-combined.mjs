import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const defs=[['hist_small_round_shield',.25,6],['hist_oval_shield',.35,8],['hist_scutum',.45,10]];
const cmd=(g,c,pid)=>{const ok=g.command(c,pid);return {ok,events:g.drainEvents()}};
function setup(g){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'},{type:'unlockPin',pin:'1234',action:'hardcore'},{type:'setFamily',on:false}])cmd(g,c);assert.equal(g.state.familyMode,false)}
function shield(g,id,dur=5){const r={id,qty:1,uid:'qa-'+id,g:0,dur};g.state.inventory.push(r);cmd(g,{type:'loadout',op:'equip',slot:'off',key:r.uid});assert.equal(g.state.hotbar[g.state.hotbarIndex],id);assert.equal(r.eq,1);return r}
function gear(g,id,slot,dur=5,grade=0){g.state.inventory.push({id,qty:1,uid:'qa-'+id,g:grade,dur});cmd(g,{type:'equipUid',uid:'qa-'+id});assert.equal(g.state.equipment[slot],id);assert.equal(g.state.equipQ[slot].dur,dur);}
function full(g){for(const [id,slot] of [['hist_segmented','chest'],['cloth_hat','head'],['hide_pants','legs'],['leather_gloves','hands'],['trail_boots','feet']])gear(g,id,slot,5,4)}
function place(g){const p=g.state.player;Object.assign(p.position,{x:255,y:g.heightAt(255,-193)+1,z:-193});p.yaw=Math.PI;}
function attack(g){const hp=g.state.vitals.hp;for(let i=0;i<120;i++){g.tick(1/30);const es=g.drainEvents();if(es.some(e=>e.type==='boss'&&e.boss==='boss_tinnik'&&e.name==='attack'))return {damage:hp-g.state.vitals.hp,stamina:g.state.vitals.stamina}}throw Error('no attack')}
function same(a,b){assert(Math.abs(a-b)<1e-7,`${a} vs ${b}`)}
const rows=[];function check(seed,id,name,fn){try{const g=createGame({seed});setup(g);rows.push({seed,id,name,pass:true,detail:fn(g)})}catch(e){rows.push({seed,id,name,pass:false,error:String(e)})}}
for(const seed of [42,43,44,2026])for(const [id,reduction,cost] of defs){
check(seed,id,'common chest and shield combine',g=>{gear(g,'hist_mail','chest');let r=shield(g,id);place(g);cmd(g,{type:'aim',on:true});let a=attack(g);same(a.damage,12*.78*(1-reduction));same(a.stamina,100-cost);assert.equal(r.dur,4);assert.equal(g.state.equipQ.chest.dur,4);return a});
check(seed,id,'full armor cap and shield',g=>{full(g);let r=shield(g,id);place(g);cmd(g,{type:'aim',on:true});let a=attack(g);same(a.damage,process.argv.includes("--cap75")?Math.max(3,12*.4*(1-reduction)):12*.4*(1-reduction));same(a.stamina,100-cost);assert.equal(r.dur,4);for(const q of Object.values(g.state.equipQ))assert.equal(q.dur,4);return a});
check(seed,id,'unarmed shield gives no passive bonus',g=>{full(g);let r=shield(g,id);place(g);let a=attack(g);same(a.damage,4.8);same(a.stamina,100);assert.equal(r.dur,5);for(const q of Object.values(g.state.equipQ))assert.equal(q.dur,4);return a});
check(seed,id,'last condition of both items works before breaking',g=>{gear(g,'hist_mail','chest',1,4);let r=shield(g,id,1);place(g);cmd(g,{type:'aim',on:true});let a=attack(g);same(a.damage,12*(1-.22*1.22)*(1-reduction));same(a.stamina,100-cost);assert.equal(r.dur,0);assert.equal(g.state.equipQ.chest.dur,0);return a});
check(seed,id,'same-instance restore clears guard but preserves equipped items',g=>{gear(g,'hist_mail','chest');let r=shield(g,id);place(g);cmd(g,{type:'aim',on:true});const save=g.serialize();assert(g.deserialize(save));assert.equal(g.state.equipment.chest,'hist_mail');let a=attack(g);same(a.damage,12*.78);same(a.stamina,100);assert.equal(g.state.inventory.find(x=>x.uid===r.uid).dur,5);assert.equal(g.state.equipQ.chest.dur,4);return a});
check(seed,id,'shield replaced by different uid after guard request',g=>{let r=shield(g,id);place(g);cmd(g,{type:'aim',on:true});r.eq=0;let newRow={id,qty:1,uid:'qa-replacement',g:0,dur:5,eq:1};g.state.inventory.push(newRow);let a=attack(g);same(a.damage,12);assert.equal(newRow.dur,5);assert.equal(r.dur,5);return a});
}
console.log(JSON.stringify({pass:rows.filter(x=>x.pass).length,fail:rows.filter(x=>!x.pass).length,rows},null,2));process.exitCode=rows.some(x=>!x.pass)?1:0;
