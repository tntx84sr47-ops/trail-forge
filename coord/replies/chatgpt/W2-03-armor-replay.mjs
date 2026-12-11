import {t as createGame} from './create-game-BSKN8Lva.js';
const rows=[];
function command(g,c){g.command(c);g.drainEvents()}
function setup(g,hard){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'}])command(g,c);if(hard){command(g,{type:'unlockPin',pin:'1234',action:'hardcore'});command(g,{type:'setFamily',on:false})}}
function place(g,p,x,z){Object.assign(p.position,{x,y:g.heightAt(x,z)+1,z});p.yaw=Math.PI;}
function gear(s,id,dur,grade){s.equipment={chest:id};s.equipQ={chest:{dur,g:grade,uid:'qa-vest'}};}
for(const seed of [42,43,44,2026])for(const kind of ['naked','common','legendary','broken','last','family','guest_naked','guest']){
 const g=createGame({seed});setup(g,kind!=='family');let p=g.state; if(kind.startsWith('guest')){g.addPlayer('qa-guest',{profile:'adult',char:'hero'});p=g.state.slices['qa-guest'];place(g,g.state.player,255, -95)}
 place(g,p.player,255,-193); if(!['naked','guest_naked'].includes(kind))gear(p,'hide_vest',kind==='broken'?0:kind==='last'?1:5,kind==='legendary'?4:0);
 const before=p.vitals.hp, dur0=p.equipQ?.chest?.dur;let events=[];for(let i=0;i<120;i++){g.tick(1/30);events.push(...g.drainEvents());if(events.some(e=>e.type==='boss'&&e.boss==='boss_tinnik'&&e.name==='attack'))break}
 const damage=before-p.vitals.hp,dur=p.equipQ?.chest?.dur;const expected=kind==='family'?0:['naked','guest_naked','broken'].includes(kind)?12:kind==='legendary'?12*(1-.15*1.22):12*.85;const expectedDur=dur0===undefined?undefined:kind==='family'||kind==='broken'?dur0:dur0-1;
 const control=rows.find(x=>x.seed===seed&&x.kind==='guest_naked');const adjusted=kind==='guest'?(control?.damage??12)-1.8:kind==='guest_naked'?11.98:expected;
 const ok=Math.abs(damage-adjusted)<1e-6&&dur===expectedDur&&events.some(e=>e.type==='boss'&&e.boss==='boss_tinnik'&&e.name==='attack')&&(!kind.startsWith('guest')||g.state.vitals.hp===100);
 rows.push({seed,kind,damage,dur,expected:adjusted,expectedDur,pass:ok,actor:events.find(e=>e.name==='hurt')?.pid});
}
console.log(JSON.stringify({pass:rows.filter(x=>x.pass).length,fail:rows.filter(x=>!x.pass).length,rows},null,2));process.exitCode=rows.some(x=>!x.pass)?1:0;
