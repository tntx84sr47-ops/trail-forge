import {t as createGame} from './create-game-BSKN8Lva.js';
import assert from 'node:assert/strict';
const rows=[];
const cmd=(g,c)=>{const ok=g.command(c);return {ok,events:g.drainEvents()}};
const bench=g=>{const p=g.state.player.position;g.state.builds.push({uid:'qa-bench',id:'workbench',mat:'wood',x:p.x+1,y:p.y,z:p.z,rot:0,sdur:100})};
const total=(g,id)=>g.state.inventory.filter(r=>r.id===id&&r.g===undefined&&r.uid===undefined&&r.dur===undefined).reduce((a,r)=>a+r.qty,0);
const xp=g=>g.state.skills[g.state.player.id]?.xp?.smith??0;
const tick=(g,n)=>{for(let i=0;i<n;i++){g.tick(1/30);g.drainEvents()}};
const repair=g=>cmd(g,{type:'repairItem',uid:'qa-axe',txId:'qa-repair'});
function check(seed,name,fn){try{const g=createGame({seed});rows.push({seed,name,pass:true,detail:fn(g)})}catch(e){rows.push({seed,name,pass:false,error:String(e)})}}
function materials(g,s,w,extra=[]){g.state.inventory=[{id:'axe',qty:1,g:0,dur:1,uid:'qa-axe'},...s.map(qty=>({id:'scrap',qty})),...w.map(qty=>({id:'wood',qty})),...extra];return g.state.inventory[0]}
function paid(g,r){bench(g);if(r==='craft_sling')g.state.inventory.push({id:'rope',qty:1},{id:'leather',qty:1});if(!g.state.unlockedRecipes.includes(r))g.state.unlockedRecipes.push(r);assert(cmd(g,{type:'craftQueue',recipeId:r,qty:1}).ok);assert.equal(g.state.craftQueue.length,1);}
for(const seed of [42,43,44,2026]){
 check(seed,'repair_split_exact',g=>{bench(g);const a=materials(g,[2,2],[1,1]);const res=repair(g);assert(res.ok);assert.equal(a.dur,100);assert.equal(total(g,'scrap'),0);assert.equal(total(g,'wood'),0);return {dur:a.dur}});
 check(seed,'repair_split_excess_replay',g=>{bench(g);const a=materials(g,[1,5],[1,3]);assert(repair(g).ok);assert.equal(a.dur,100);assert.equal(total(g,'scrap'),2);assert.equal(total(g,'wood'),2);a.dur=1;assert(!repair(g).ok);assert.equal(a.dur,1);assert.equal(total(g,'scrap'),2);return {scrap:2,wood:2}});
 check(seed,'repair_normal_control',g=>{bench(g);const a=materials(g,[4],[2]);assert(repair(g).ok);assert.equal(a.dur,100);assert.equal(total(g,'scrap'),0);assert.equal(total(g,'wood'),0);return {dur:100}});
 check(seed,'repair_missing_atomic_retry',g=>{bench(g);const a=materials(g,[1,2],[2]);const before=JSON.stringify(g.state.inventory);assert(!repair(g).ok);assert.equal(JSON.stringify(g.state.inventory),before);g.state.inventory.push({id:'scrap',qty:1});assert(repair(g).ok);assert.equal(a.dur,100);assert.equal(total(g,'scrap'),0);assert.equal(total(g,'wood'),0);return {dur:100}});
 check(seed,'repair_graded_excluded',g=>{bench(g);const a=materials(g,[3],[2],[{id:'scrap',qty:8,g:1}]);const before=JSON.stringify(g.state.inventory);assert(!repair(g).ok);assert.equal(a.dur,1);assert.equal(JSON.stringify(g.state.inventory),before);return {dur:1}});
 check(seed,'repair_save_split',g=>{bench(g);materials(g,[2,2],[1,1]);const h=createGame({seed});assert(h.deserialize(g.serialize()));const a=h.state.inventory.find(r=>r.uid==='qa-axe');assert(a);assert(repair(h).ok);assert.equal(a.dur,100);assert.equal(total(h,'scrap'),0);assert.equal(total(h,'wood'),0);return {dur:100}});
 for(const [recipe,id,expected] of [['craft_bow','bow',1],['craft_sling','sling',1],['craft_axe','axe',1],['craft_rope','rope',1]])check(seed,'profession_'+id,g=>{const before=xp(g);paid(g,recipe);tick(g,180);assert.equal(g.state.craftQueue.length,0);assert(g.state.inventory.some(r=>r.id===id));assert.equal(xp(g)-before,expected);const h=createGame({seed});assert(h.deserialize(g.serialize()));assert.equal(xp(h),xp(g));return {delta:xp(g)-before}});
 check(seed,'profession_cancel_no_xp',g=>{const before=xp(g);paid(g,'craft_bow');tick(g,10);cmd(g,{type:'craftCancel',index:0});tick(g,180);assert.equal(xp(g),before);assert(!g.state.inventory.some(r=>r.id==='bow'));return {delta:0}});
 check(seed,'profession_rank_threshold',g=>{g.state.skills[g.state.player.id].xp={smith:9};paid(g,'craft_bow');tick(g,180);assert.equal(xp(g),10);return {xp:10}});
}
console.log(JSON.stringify({pass:rows.filter(r=>r.pass).length,fail:rows.filter(r=>!r.pass).length,rows},null,2));process.exitCode=rows.some(r=>!r.pass)?1:0;
