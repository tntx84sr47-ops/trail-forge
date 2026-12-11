import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const recipes=JSON.parse(fs.readFileSync(new URL('./recipes-review.json',import.meta.url),'utf8'));
const rows=[];
function cmd(g,c){let ok=g.command(c);return {ok,events:g.drainEvents()}}
function setup(g,hard=true){for(const c of [{type:'setFamily',on:true},{type:'setPin',pin:'1234'},{type:'unlockPin',pin:'1234',action:'settings'},{type:'setProfile',profile:'adult'}])cmd(g,c);if(hard){cmd(g,{type:'unlockPin',pin:'1234',action:'hardcore'});cmd(g,{type:'setFamily',on:false})}assert.equal(g.state.familyMode,!hard)}
const qty=(g,id)=>g.state.inventory.filter(r=>r.id===id).reduce((n,r)=>n+r.qty,0);
const budget=(g,r)=>Object.fromEntries(Object.keys(r.cost).map(k=>[k,qty(g,k)]));
function fund(g,r){for(const [id,n] of Object.entries(r.cost)){const inv=g.state.inventory;for(let i=inv.length-1;i>=0;i--)if(inv[i].id===id)inv.splice(i,1);inv.push({id,qty:n+6})}}
function bench(g,broken=false){const p=g.state.player.position;g.state.builds.push({uid:'qa-bench',id:'workbench',mat:'wood',x:p.x+1,y:p.y,z:p.z,rot:0,sdur:broken?0:100});}
function unlock(g,r){if(!g.state.unlockedRecipes.includes(r.id))g.state.unlockedRecipes.push(r.id)}
function tick(g,n){for(let i=0;i<n;i++){g.tick(1/30);g.drainEvents()}}
function complete(g,r){for(let i=0;i<600&&g.state.craftQueue.length;i++)tick(g,1);assert.equal(g.state.craftQueue.length,0);const a=g.state.inventory.filter(x=>x.id===r.output);assert.equal(a.length,1);assert(a[0].uid&&a[0].dur>0);assert.equal(a[0].qty,1);return a[0]}
function queued(g,r){cmd(g,{type:'craftQueue',recipeId:r.id,qty:1});assert.equal(g.state.craftQueue.length,1)}
function check(seed,r,name,fn){try{const g=createGame({seed});setup(g,name!=='Family rejects');rows.push({seed,id:r.output,name,pass:true,detail:fn(g)})}catch(e){rows.push({seed,id:r.output,name,pass:false,error:String(e)})}}
for(const seed of [42,43,44,2026])for(const r of recipes){
 check(seed,r,'paid queue completion',g=>{bench(g);unlock(g,r);fund(g,r);const before=budget(g,r);queued(g,r);for(const [id,n] of Object.entries(r.cost))assert.equal(qty(g,id),before[id]-n);const a=complete(g,r);assert.equal(g.state.builds.find(x=>x.uid==='qa-bench').sdur,99);return {uid:a.uid,grade:a.g,dur:a.dur}});
 check(seed,r,'cancel returns exact paid resources',g=>{bench(g);unlock(g,r);fund(g,r);const before=budget(g,r);queued(g,r);tick(g,10);cmd(g,{type:'craftCancel',index:0});assert.deepEqual(budget(g,r),before);assert.equal(g.state.craftQueue.length,0);assert.equal(qty(g,r.output),0);return before});
 check(seed,r,'save queued job then finish once',g=>{bench(g);unlock(g,r);fund(g,r);const before=budget(g,r);queued(g,r);tick(g,10);let h=createGame({seed});assert(h.deserialize(g.serialize()));assert.equal(h.state.craftQueue.length,1);const a=complete(h,r);for(const [id,n] of Object.entries(r.cost))assert.equal(qty(h,id),before[id]-n);tick(h,5);assert.equal(qty(h,r.output),1);return {uid:a.uid,dur:a.dur}});
 check(seed,r,'Family rejects',g=>{bench(g);unlock(g,r);fund(g,r);const before=budget(g,r);cmd(g,{type:'craftQueue',recipeId:r.id,qty:1});cmd(g,{type:'craft',recipeId:r.id});assert.equal(g.state.craftQueue.length,0);assert.equal(qty(g,r.output),0);assert.deepEqual(budget(g,r),before);return {refused:true}});
 check(seed,r,'missing materials refuses',g=>{bench(g);unlock(g,r);fund(g,r);let inv=g.state.inventory,k=Object.keys(r.cost)[0];for(let i=inv.length-1;i>=0;i--)if(inv[i].id===k)inv.splice(i,1);const before=budget(g,r);cmd(g,{type:'craftQueue',recipeId:r.id,qty:1});assert.equal(g.state.craftQueue.length,0);assert.deepEqual(budget(g,r),before);return {refused:true}});
 check(seed,r,'broken station refuses',g=>{bench(g,true);unlock(g,r);fund(g,r);const before=budget(g,r);cmd(g,{type:'craftQueue',recipeId:r.id,qty:1});assert.equal(g.state.craftQueue.length,0);assert.deepEqual(budget(g,r),before);return {refused:true}});
 check(seed,r,'repair exact UID and repeat transaction',g=>{bench(g);unlock(g,r);fund(g,r);queued(g,r);let a=complete(g,r);let max=a.dur;a.dur=1;for(const id of ['scrap','hide','wood']){const inv=g.state.inventory,n=qty(g,id)+20;for(let i=inv.length-1;i>=0;i--)if(inv[i].id===id)inv.splice(i,1);inv.push({id,qty:n})}let b={scrap:qty(g,'scrap'),hide:qty(g,'hide'),wood:qty(g,'wood')};cmd(g,{type:'repairItem',uid:a.uid,txId:'qa-repair'});assert.equal(a.dur,max);let after={scrap:qty(g,'scrap'),hide:qty(g,'hide'),wood:qty(g,'wood')};assert(after.scrap<b.scrap);cmd(g,{type:'repairItem',uid:a.uid,txId:'qa-repair'});assert.deepEqual({scrap:qty(g,'scrap'),hide:qty(g,'hide'),wood:qty(g,'wood')},after);return {uid:a.uid,max,cost:Object.fromEntries(Object.keys(b).map(k=>[k,b[k]-after[k]]))}});
 if(r.meta.unlock!=='start')check(seed,r,'locked recipe refuses',g=>{bench(g);fund(g,r);assert(!g.state.unlockedRecipes.includes(r.id));let before=budget(g,r);cmd(g,{type:'craftQueue',recipeId:r.id,qty:1});assert.equal(g.state.craftQueue.length,0);assert.deepEqual(budget(g,r),before);return {refused:true}});
}
console.log(JSON.stringify({pass:rows.filter(x=>x.pass).length,fail:rows.filter(x=>!x.pass).length,rows},null,2));process.exitCode=rows.some(x=>!x.pass)?1:0;
