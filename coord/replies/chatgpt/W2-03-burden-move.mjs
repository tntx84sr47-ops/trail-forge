import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const defs=[['hist_mail',22,-1,100],['hist_scale',24,-1.5,80],['hist_segmented',26,-2,120]];
const cmd=(g,c)=>{const ok=g.command(c);return {ok,events:g.drainEvents()}};
function setup(g){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'},{type:'unlockPin',pin:'1234',action:'hardcore'},{type:'setFamily',on:false}])cmd(g,c)}
function equip(g,id,slot,dur=5,grade=0){g.state.inventory.push({id,qty:1,uid:'qa-'+id,g:grade,dur});cmd(g,{type:'equipUid',uid:'qa-'+id});assert.equal(g.state.equipment[slot],id);assert.equal(g.state.equipQ[slot].uid,'qa-'+id);}
function move(g){const p=g.state.player;const x=p.position.x,z=p.position.z;cmd(g,{type:'move',x:1,z:0,sprint:false});for(let i=0;i<30;i++){g.tick(1/30);g.drainEvents()}cmd(g,{type:'move',x:0,z:0});return Math.hypot(p.position.x-x,p.position.z-z)}
function attack(g){let p=g.state.player;Object.assign(p.position,{x:255,y:g.heightAt(255,-193)+1,z:-193});p.yaw=Math.PI;let hp=g.state.vitals.hp;for(let i=0;i<120;i++){g.tick(1/30);let es=g.drainEvents();if(es.some(e=>e.type==='boss'&&e.boss==='boss_tinnik'&&e.name==='attack'))return hp-g.state.vitals.hp}throw Error('no boss attack')}
const rows=[];function check(seed,id,name,f){try{rows.push({seed,id,name,pass:true,detail:f()})}catch(e){rows.push({seed,id,name,pass:false,error:String(e)})}}
const fresh=seed=>{const g=createGame({seed});setup(g);return g};
for(const seed of [42,43,44,2026]){
const naked=move(fresh(seed));assert(naked>1);
for(const [id,armor,mobility,dur] of defs){
 check(seed,id,'walking mobility vs same seed control',()=>{const g=fresh(seed);equip(g,id,'chest',dur);const distance=move(g);const ratio=distance/naked;assert(ratio<1);return {naked,distance,ratio,nominal:1+.04*mobility}});
 check(seed,id,'broken armor retains burden',()=>{const g=fresh(seed);equip(g,id,'chest',0);const distance=move(g);assert(Math.abs(distance/naked-(1+.04*mobility))<1e-7);return {distance,naked}});
}
 check(seed,'hist_segmented','multiple legendary pieces keep 60 percent armor cap',()=>{const g=fresh(seed);for(const [id,slot] of [['hist_segmented','chest'],['cloth_hat','head'],['hide_pants','legs'],['leather_gloves','hands'],['trail_boots','feet']])equip(g,id,slot,5,4);const damage=attack(g);const armor=(26+5+10+5+5)*1.22;assert(armor>60);assert(Math.abs(damage-4.8)<1e-7);for(const [slot,q] of Object.entries(g.state.equipQ))assert.equal(q.dur,4,slot);return {armor,damage}});
}
console.log(JSON.stringify({pass:rows.filter(x=>x.pass).length,fail:rows.filter(x=>!x.pass).length,rows},null,2));process.exitCode=rows.some(x=>!x.pass)?1:0;
