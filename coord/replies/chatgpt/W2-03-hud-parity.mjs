import {t as createGame} from './create-game-BSKN8Lva.js';
import * as old from './hud-old/weapon-info.mjs';
import * as candidate from './hud-new/weapon-info.mjs';
import assert from 'node:assert/strict';
const ids=['axe','pick','hammer','sickle','hist_staff','hist_club','hist_knife','hist_gladius','hist_hasta'];
const cmd=(g,c)=>{g.command(c);return g.drainEvents()};
function hard(g){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'},{type:'unlockPin',pin:'1234',action:'hardcore'},{type:'setFamily',on:false}])cmd(g,c);assert.equal(g.state.familyMode,false)}
function target(g){const p=g.state.player,x=p.position.x+Math.sin(p.yaw)*1.2,z=p.position.z+Math.cos(p.yaw)*1.2,m={uid:'qa-mob',id:'wolf',x,y:g.heightAt(x,z),z,yaw:0,mode:'idle',t:0,bar:100,barMax:100,target:null,home:{x,z}};g.state.combat={mobs:[m],rest:{},rng:123,seq:1,spawnT:0};return m}
const rows=[];for(const seed of [42,43,44,2026])for(const id of ids)for(const [g,dur] of [[0,5],[4,5],[4,0]]){
 const game=createGame({seed});hard(game);const r={id,qty:1,uid:'qa-'+id,g,dur,eq:1};game.state.inventory.push(r);cmd(game,{type:'setHotbarItem',slot:0,itemId:id});assert.equal(game.state.hotbar[0],id);assert.equal(game.state.vitals.level,1);
 const m=target(game),mul=dur>0&&g===4?1.22:1;const b=old.weaponInfo(id,true,mul),a=candidate.weaponInfo(id,true,mul,dur>0);cmd(game,{type:'strike'});const hit=Math.round(100-m.bar);assert.equal(r.dur,Math.max(0,dur-1));rows.push({seed,id,g,dur,hit,old:b.hit,new:a.hit,oldPass:b.hit===hit,newPass:a.hit===hit});
 assert.equal(candidate.weaponInfo(id,false,mul,dur>0),null);if(dur===0){assert.equal(a.pace,.6);assert.equal(a.reach,2.6);}
 assert(candidate.weaponLine(id,a,true,true).includes('урон '+hit));assert(candidate.weaponLine(id,a,false,true).includes('damage '+hit));
}
// Exact old/new comparison of ranged cards, unchanged across modes and representative grades.
let ranged=0;for(const id of ['bow','crossbow','sling','lasso','dart_rifle','net_gun'])for(const mode of [true,false])for(const mul of [1,1.22]){assert.deepEqual(candidate.weaponInfo(id,mode,mul),old.weaponInfo(id,mode,mul));ranged++}
const n=rows.filter(x=>x.newPass).length,o=rows.filter(x=>x.oldPass).length;console.log(JSON.stringify({total:rows.length,oldPass:o,newPass:n,rangedParity:ranged,rows},null,2));process.exitCode=n===rows.length?0:1;
