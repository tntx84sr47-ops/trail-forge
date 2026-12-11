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
const hits={hist_staff:12,hist_club:14,hist_knife:8,hist_gladius:16,hist_hasta:18};
for(const seed of [42,43,44,2026])for(const r of recipes){
 check(seed,r,'paid craft -> owned equip -> actual hit -> repair -> restore',g=>{
 bench(g);unlock(g,r);fund(g,r);queued(g,r);const a=complete(g,r),max=a.dur,uid=a.uid,grade=a.g;
 cmd(g,{type:'loadout',op:'equip',slot:'main',key:uid});assert.equal(g.state.hotbar[g.state.hotbarIndex],r.output);assert.equal(a.eq,1);
 const p=g.state.player,x=p.position.x+Math.sin(p.yaw)*1.2,z=p.position.z+Math.cos(p.yaw)*1.2,m={uid:'qa-mob',id:'wolf',x,y:g.heightAt(x,z),z,yaw:0,mode:'idle',t:0,bar:100,barMax:100,target:null,home:{x,z}};g.state.combat={mobs:[m],rest:{},rng:123,seq:1,spawnT:0};
 const hit=cmd(g,{type:'strike'});assert(hit.events.some(e=>e.name==='hit'&&e.type==='mob'));assert(m.bar<100);assert.equal(a.dur,max-1);assert(100-m.bar>=hits[r.output]);
 for(const id of ['scrap','hide','wood']){const inv=g.state.inventory,n=qty(g,id)+20;for(let i=inv.length-1;i>=0;i--)if(inv[i].id===id)inv.splice(i,1);inv.push({id,qty:n})}
 const before=qty(g,'scrap');cmd(g,{type:'repairItem',uid,txId:'qa-repair-cycle'});assert.equal(a.dur,max);assert(qty(g,'scrap')<before);
 const h=createGame({seed});assert(h.deserialize(g.serialize()));const b=h.state.inventory.find(x=>x.uid===uid);assert(b&&b.id===r.output&&b.dur===max&&b.g===grade&&b.eq===1);assert.equal(h.state.hotbar[h.state.hotbarIndex],r.output);return {uid,grade,damage:100-m.bar,max};
 });
}
console.log(JSON.stringify({pass:rows.filter(x=>x.pass).length,fail:rows.filter(x=>!x.pass).length,rows},null,2));process.exitCode=rows.some(x=>!x.pass)?1:0;
