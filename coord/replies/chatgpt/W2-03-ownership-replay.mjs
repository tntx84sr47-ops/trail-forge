import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const cmd=(g,c,pid)=>{let ok=g.command(c,pid);return {ok,events:g.drainEvents()}};
function hard(g){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'},{type:'unlockPin',pin:'1234',action:'hardcore'},{type:'setFamily',on:false}])cmd(g,c);assert.equal(g.state.familyMode,false)}
const qty=(g,id)=>g.state.inventory.filter(r=>r.id===id).reduce((a,r)=>a+r.qty,0);
const results=[];
for(const seed of [42,43,44,2026])for(const tool of ['bow','crossbow','sling'])for(const variant of ['unowned','owned']){
const g=createGame({seed});hard(g);assert.equal(qty(g,tool),0);if(variant==='owned')g.state.inventory.push({id:tool,qty:1,uid:'qa-'+tool,g:0,dur:5,eq:1});
const ammo={bow:'arrow',crossbow:'crossbow_bolt',sling:'stone'}[tool];g.state.inventory=g.state.inventory.filter(r=>r.id!==ammo);g.state.inventory.push({id:ammo,qty:2});
const before=g.state.hotbar[0];cmd(g,{type:'setHotbarItem',slot:0,itemId:tool});const selected=g.state.hotbar[0];cmd(g,{type:'aim',on:true});for(let i=0;i<60;i++){g.tick(1/30);g.drainEvents()};const e=cmd(g,{type:'fire'}).events;const shot=e.some(x=>x.name==='throw');const ammoAfter=qty(g,ammo);const pass=variant==='owned'?selected===tool&&shot&&ammoAfter===1:selected===before&&!shot&&ammoAfter===2;
results.push({seed,tool,variant,before,selected,shot,ammoAfter,pass});
}
console.log(JSON.stringify({pass:results.filter(x=>x.pass).length,fail:results.filter(x=>!x.pass).length,results},null,2));process.exitCode=results.some(x=>!x.pass)?1:0;
