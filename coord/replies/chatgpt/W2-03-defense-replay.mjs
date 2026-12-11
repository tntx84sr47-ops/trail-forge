import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const defs=[['hist_mail',22,-1,100],['hist_scale',24,-1.5,80],['hist_segmented',26,-2,120]];
const cmd=(g,c)=>{const ok=g.command(c);return {ok,events:g.drainEvents()}};
function setup(g,hard=true){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'}])cmd(g,c);if(hard){cmd(g,{type:'unlockPin',pin:'1234',action:'hardcore'});cmd(g,{type:'setFamily',on:false})}}
function equip(g,id,dur,grade=0){g.state.inventory.push({id,qty:1,uid:'qa-'+id,g:grade,dur});cmd(g,{type:'equipUid',uid:'qa-'+id});assert.equal(g.state.equipment.chest,id);assert.equal(g.state.equipQ.chest.uid,'qa-'+id);assert.equal(g.state.equipQ.chest.dur,dur);assert(!g.state.inventory.some(r=>r.uid==='qa-'+id));}
function attack(g){let p=g.state.player;Object.assign(p.position,{x:255,y:g.heightAt(255,-193)+1,z:-193});p.yaw=Math.PI;let hp=g.state.vitals.hp;for(let i=0;i<120;i++){g.tick(1/30);let es=g.drainEvents();if(es.some(e=>e.type==='boss'&&e.boss==='boss_tinnik'&&e.name==='attack'))return hp-g.state.vitals.hp}throw Error('no boss attack')}
const rows=[];function check(seed,id,name,f){try{const g=createGame({seed});setup(g);rows.push({seed,id,name,pass:true,detail:f(g)})}catch(e){rows.push({seed,id,name,pass:false,error:String(e)})}}
for(const seed of [42,43,44,2026])for(const [id,armor,mobility,dur] of defs){
 check(seed,id,'owned equip and actual boss damage',g=>{equip(g,id,dur);const damage=attack(g);assert(Math.abs(damage-12*(1-armor/100))<1e-7);assert.equal(g.state.equipQ.chest.dur,dur-1);return {damage,dur:g.state.equipQ.chest.dur}});
 check(seed,id,'last legendary protection and save restore',g=>{equip(g,id,1,4);let h=createGame({seed});assert(h.deserialize(g.serialize()));assert.equal(h.state.equipQ.chest.uid,'qa-'+id);assert.equal(h.state.equipQ.chest.dur,1);const damage=attack(h);assert(Math.abs(damage-12*(1-armor*1.22/100))<1e-7);assert.equal(h.state.equipQ.chest.dur,0);return {damage,dur:0}});
 check(seed,id,'broken gear no protection',g=>{equip(g,id,0);const damage=attack(g);assert(Math.abs(damage-12)<1e-7);assert.equal(g.state.equipQ.chest.dur,0);return {damage}});
 check(seed,id,'unequip returns one same UID',g=>{equip(g,id,dur);cmd(g,{type:'unequip',slot:'chest'});assert(!g.state.equipment.chest);let a=g.state.inventory.filter(r=>r.uid==='qa-'+id);assert.equal(a.length,1);assert.equal(a[0].dur,dur);return {dur}});
 check(seed,id,'absent UID cannot equip',g=>{cmd(g,{type:'equipUid',uid:'qa-'+id});assert.notEqual(g.state.equipment.chest,id);return {refused:true}});
}
console.log(JSON.stringify({pass:rows.filter(x=>x.pass).length,fail:rows.filter(x=>!x.pass).length,rows},null,2));process.exitCode=rows.some(x=>!x.pass)?1:0;
